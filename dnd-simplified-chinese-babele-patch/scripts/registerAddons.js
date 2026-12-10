export const MODULE_ID = 'dnd-simplified-chinese-babele-patch';

export async function registerAddons(babele) {
    babele.registerConverters({
        "effects": effectsConverter,
        "advancement": advancementConverter,
        "activities": activitiesConverter,
        "dynamicname": nameConverter,
        "itemsConverter": itemsConverter,
        "advancementitemsConverter":advancementitemsConverter
    });
    await registerCustomMappings(babele);
}

async function registerCustomMappings(babele) {
    const response = await fetch(`/modules/${MODULE_ID}/rules/mapping.json`);
    if (!response.ok) {
        throw new Error(`Failed to load JSON file: ${response.statusText}`);
    }
    babele.registerMapping(await response.json())
}

function effectsConverter(originalValues, translations, data, translatedCompendium, allTranslations) {
    if (!translations || !Array.isArray(originalValues)) return originalValues;
    return originalValues.map(data => {
        const translation = translations[data.name];
        if (!translation) return data;
        return foundry.utils.mergeObject(data, {
            name: translation.name ?? data.name,
            description: translation.description ?? data.description
        });
    });
}

function advancementConverter(originalValues, translations, data, translatedCompendium, allTranslations) {
    if (!translations || !Array.isArray(originalValues)) return originalValues;
    return originalValues.map(data => {
        const key = [data?.title, data?.configuration?.identifier, data?.id, data?._id]
            .find(v => typeof v === "string" && v.length);
        const translation = key ? translations[key] : null;
        if (!translation) return data;
        return foundry.utils.mergeObject(data, {
            configuration: foundry.utils.mergeObject(
                data.configuration,
                { identifier: data.configuration.identifier ?? data.title.slugify() }
            ),
            title: translation.title ?? translation.name ?? data.title,
            hint: translation.hint ?? translation.condition ?? data.description
        });
    });
}

function activitiesConverter(originalValues, translations, data, translatedCompendium, allTranslations) {
    if (!translations || !originalValues || typeof originalValues !== "object" || Array.isArray(originalValues)) {
        return originalValues;
    }
    return Object.fromEntries(
        Object.entries(originalValues).map(([key, activity]) => {
            const translation = translations[key] ?? translations[activity.name] ??
                (!activity.name ? translations[activity.type] : undefined);
            if (!translation) return [key, activity];

            const updates = {};
            if (translation.name != null) updates.name = translation.name;
            if (translation.hint != null) updates.hint = translation.hint;
            const description = translation.description;
            if (activity.description && typeof activity.description === "object" && !Array.isArray(activity.description)) {
                if (typeof description === "string") updates.description = { value: description };
                else if (description && typeof description === "object" && !Array.isArray(description)) {
                    updates.description = { ...description };
                }
                if (translation.chatFlavor != null) {
                    updates.description ??= {};
                    updates.description.chatFlavor = translation.chatFlavor;
                }
            } else if (description != null) {
                updates.description = description;
            }
            if (translation.condition != null) {
                if (activity.activation) updates.activation = { condition: translation.condition };
                else updates.condition = translation.condition;
            }
            if (typeof translation.roll === "string" && activity.roll) {
                updates.roll = { name: translation.roll };
            }
            const affects = translation.affects?.special ?? translation.affectsSpecial;
            if (affects != null && activity.target?.affects) {
                updates.target = { affects: { special: affects } };
            }
            const range = translation.range?.special ?? translation.rangeSpecial;
            if (range != null && activity.range) updates.range = { special: range };
            return [key, foundry.utils.mergeObject(activity, updates, { inplace: false })];
        })
    );
}

function nameConverter(originalValues, translations, data, translatedCompendium, allTranslations) {
    const original = originalValues ?? data?.name;
    if (!translations) return original;
    if (game.settings.get(MODULE_ID, 'namesetting')) {
        return `${translations} ${original}`;
    }
    return translations;
}

function itemsConverter(originalValues, translations, data, translatedCompendium, allTranslations) {
    if (!translations || !Array.isArray(originalValues)) return originalValues;
    const bilingual = game.settings.get(MODULE_ID, 'namesetting');

    return originalValues.map(item => {
        const t = translations[item.name];
        if (!t) return item;

        const translatedName = t.name ?? item.name;
        const name = bilingual ? `${translatedName} ${item.name}` : translatedName;

        const updates = { name };
        if (t.description) {
            updates.system = foundry.utils.mergeObject(item.system || {}, {
                description: { value: t.description }
            });
        }

        return foundry.utils.mergeObject(item, updates);
    });
}

function advancementitemsConverter(originalValues, translations, data, translatedCompendium, allTranslations) {
    const original = originalValues ?? data?.name;
    if (!translations) return original;
    if (game.settings.get(MODULE_ID, 'namesetting')) {
        return `${translations} ${original}`;
    }
    return translations;
}
