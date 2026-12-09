(() => {
  if (window.__EDITH_CONTENT_READY__) return;
  window.__EDITH_CONTENT_READY__ = true;
  const SENSITIVE_NAME = /(password|passwd|secret|token|api.?key|email|e-mail|phone|mobile|address|street|postal|card|iban|account|username|user.?name)/i;
  function visible(element) {
    const style = window.getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return style.display !== "none" && style.visibility !== "hidden" && Number(style.opacity) !== 0 && rect.width > 0 && rect.height > 0;
  }
  function editableFields() {
    return Array.from(document.querySelectorAll("textarea, input, select, [contenteditable='true']")).filter((element) => {
      if (!visible(element) || element.disabled || element.readOnly) return false;
      const tag = element.tagName.toLowerCase();
      const type = (element.getAttribute("type") || "text").toLowerCase();
      if (tag === "input" && !["text", "search", "number"].includes(type)) return false;
      if (tag === "input" && (element.autocomplete || "").toLowerCase().includes("cc-")) return false;
      const name = (element.name || "") + " " + (element.id || "") + " " + (element.getAttribute("aria-label") || "");
      if (SENSITIVE_NAME.test(name)) return false;
      return tag === "textarea" || tag === "select" || tag === "input" || element.isContentEditable;
    });
  }
  function labelFor(element) {
    const labels = element.labels ? Array.from(element.labels).map((label) => label.innerText) : [];
    const aria = element.getAttribute("aria-label") || "";
    const labelledBy = element.getAttribute("aria-labelledby");
    let ariaText = "";
    if (labelledBy) ariaText = labelledBy.split(/\s+/).map((id) => document.getElementById(id))
      .filter(Boolean).map((node) => node.innerText).join(" ");
    const parentText = element.parentElement ? element.parentElement.innerText : "";
    return (labels.join(" ") || aria || ariaText || element.getAttribute("placeholder") ||
      element.getAttribute("name") || element.id || parentText || "Antwoordveld")
      .replace(/\s+/g, " ").trim().slice(0, 240);
  }
  function fingerprintFor(fields) {
    return fields.map((element, index) => [
      index, element.tagName.toLowerCase(), element.id || "", element.name || "",
      element.getAttribute("placeholder") || "", element.getAttribute("aria-label") || ""
    ].join("|")).join("::");
  }
  function capture() {
    const fields = editableFields();
    return {
      title: document.title,
      text: document.body ? document.body.innerText.slice(0, 18000) : "",
      fields: fields.slice(0, 60).map((element, index) => ({
        index, label: labelFor(element),
        type: element.tagName.toLowerCase() === "input" ? (element.type || "text") : element.tagName.toLowerCase(),
        placeholder: element.getAttribute("placeholder") || "",
        currentValue: String(element.value || element.innerText || "").slice(0, 1200)
      })),
      fingerprint: fingerprintFor(fields)
    };
  }
  function setValue(element, value) {
    const tag = element.tagName.toLowerCase();
    if (tag === "select") {
      const option = Array.from(element.options).find((item) =>
        item.value.toLowerCase() === value.toLowerCase() || item.textContent.trim().toLowerCase() === value.toLowerCase());
      if (!option) return false;
      element.value = option.value;
    } else if (element.isContentEditable) {
      element.textContent = value;
    } else {
      const prototype = tag === "textarea" ? HTMLTextAreaElement.prototype : tag === "input" ? HTMLInputElement.prototype : null;
      const setter = prototype && Object.getOwnPropertyDescriptor(prototype, "value");
      if (setter && setter.set) setter.set.call(element, value);
      else element.value = value;
    }
    element.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: value }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }
  function apply(message) {
    const fields = editableFields();
    if (fingerprintFor(fields) !== message.fingerprint) {
      return { ok: false, error: "De pagina of antwoordvelden zijn veranderd. Scan de opdracht opnieuw." };
    }
    let filled = 0;
    const skipped = [];
    for (const answer of message.answers || []) {
      const index = Number(answer.fieldIndex);
      if (!Number.isInteger(index) || index < 0 || index >= fields.length || typeof answer.value !== "string") {
        skipped.push(index); continue;
      }
      const element = fields[index];
      if (!visible(element) || element.disabled || element.readOnly) { skipped.push(index); continue; }
      if (setValue(element, answer.value)) filled += 1;
      else skipped.push(index);
    }
    return { ok: true, filled, skipped };
  }
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message && message.type === "EDITH_CAPTURE") { sendResponse(capture()); return false; }
    if (message && message.type === "EDITH_APPLY") { sendResponse(apply(message)); return false; }
    return false;
  });
})();