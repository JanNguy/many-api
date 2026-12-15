import {
    CATEGORIES,
    CATEGORY_ORDER,
    classify
} from "../../shared/classification.js";

export function createCategorySummary(element) {
    return { update };

    function update(captures) {
        const counts = Object.fromEntries(
            CATEGORY_ORDER.map((id) => [id, 0])
        );

        for (const capture of captures) {
            const category = classify(capture);
            counts[category.id] = (counts[category.id] ?? 0) + 1;
        }

        element.textContent = "";

        for (const id of CATEGORY_ORDER) {
            const category = CATEGORIES[id];

            const item = document.createElement("span");
            item.className = "cat-count";
            item.dataset.cat = id;
            item.textContent = `${category.label} ${counts[id]}`;
            item.title = `${category.decisionLabel} — ${category.description}`;

            element.append(item);
        }
    }
}
