"use strict";

const crypto = require("node:crypto");

const settings = require("./industry-profiles.json");

function fields(base) {
    return {
        ...base,
        productionType: {...base.productionType, options: [
            ...base.productionType.options,
            ...Object.entries(settings).map(([id, setting]) => [id, setting.label])
        ]}
    };
}

function routedBank(bank, activity) {
    if (!Object.hasOwn(settings, activity)) return bank;
    const profile = settings[activity];
    function routeRule(rule) {
        if (!rule) return rule;
        if (rule.all) return {...rule, all: rule.all.map(routeRule)};
        if (rule.any) return {...rule, any: rule.any.map(routeRule)};
        if (!profile.internalAssets && rule.intake === "productionType" && rule.notIn?.includes("trade")) {
            return {...rule, notIn: [...rule.notIn, activity]};
        }
        return rule;
    }
    const questions = bank.questions.map(question => ({
        ...question, conditionalLogic: routeRule(question.conditionalLogic)
    }));
    for (const [id, sourceId, text] of [profile.scan, profile.deep]) {
        const original = bank.questions.find(question => question.id === sourceId);
        questions.push({...original, id, text, conditionalLogic: null, criticality: "medium", help: null});
    }
    return {...bank, questions};
}

function fingerprint(base, activity) {
    if (!Object.hasOwn(settings, activity)) return base;
    return crypto.createHash("sha256").update(base).update("activity-v1")
        .update(activity).update(JSON.stringify(settings[activity])).digest("hex");
}

module.exports = { fields, routedBank, fingerprint };
