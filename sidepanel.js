const $ = (id) => document.getElementById(id);
let pageContext = null;
let handyResult = null;
let chatHistory = [];
let busy = false;
function setBusy(value) {
  busy = value;
  $("statusDot").classList.toggle("busy", value);
  $("sendButton").disabled = value;
  $("readPageButton").disabled = value;
  $("runHandyButton").disabled = value;
  $("testButton").disabled = value;
}
function setError(error) {
  $("statusDot").classList.add("error");
  window.setTimeout(() => $("statusDot").classList.remove("error"), 2500);
  return error && error.message ? error.message : String(error);
}
async function callBackground(type, data) {
  const response = await chrome.runtime.sendMessage({ type, ...(data || {}) });
  if (!response || !response.ok) throw new Error(response && response.error ? response.error : "Onbekende extensiefout.");
  return response.data;
}
function switchView(name) {
  document.querySelectorAll(".tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.view === name));
  document.querySelectorAll(".view").forEach((view) => view.classList.toggle("active", view.id === name + "View"));
}
document.querySelectorAll(".tab").forEach((tab) => tab.addEventListener("click", () => switchView(tab.dataset.view)));
function addMessage(role, content) {
  const welcome = document.querySelector(".welcome");
  if (welcome) welcome.remove();
  const wrapper = document.createElement("div");
  wrapper.className = "message " + role;
  const label = document.createElement("span");
  label.className = "message-label";
  label.textContent = role === "user" ? "JIJ" : "E.D.I.T.H.";
  const body = document.createElement("div");
  body.textContent = content;
  wrapper.append(label, body);
  $("messages").appendChild(wrapper);
  $("messages").scrollTop = $("messages").scrollHeight;
}
async function requestPageAccess() {
  const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  const tab = tabs[0];
  if (!tab || !tab.url || !/^https?:\/\//i.test(tab.url)) throw new Error("Open eerst een normale http- of https-webpagina.");
  const origin = new URL(tab.url).origin;
  const granted = await chrome.permissions.contains({ origins: [origin + "/*"] });
  if (!granted) {
    const accepted = await chrome.permissions.request({ origins: [origin + "/*"] });
    if (!accepted) throw new Error("Toegang tot deze website is niet toegestaan. Geef de domeintoestemming om de pagina te lezen.");
  }
  return callBackground("EDITH_CAPTURE_PAGE");
}
async function readPage() {
  setBusy(true);
  try {
    pageContext = await requestPageAccess();
    $("pageLabel").textContent = pageContext.title || pageContext.url;
    $("includeContext").checked = true;
    return pageContext;
  } catch (error) { throw new Error(setError(error)); }
  finally { setBusy(false); }
}
$("readPageButton").addEventListener("click", async () => {
  try {
    await readPage();
    addMessage("assistant", "Pagina gelezen. Ik kan deze inhoud nu als context gebruiken in onze chat.");
  } catch (error) { addMessage("assistant", setError(error)); }
});
$("chatForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (busy) return;
  const text = $("chatInput").value.trim();
  if (!text) return;
  try {
    let context = pageContext;
    if ($("includeContext").checked && !context) context = await readPage();
    $("chatInput").value = "";
    chatHistory.push({ role: "user", content: text });
    addMessage("user", text);
    setBusy(true);
    const reply = await callBackground("EDITH_CHAT", { messages: chatHistory, pageContext: $("includeContext").checked ? context : null });
    chatHistory.push({ role: "assistant", content: reply });
    addMessage("assistant", reply);
  } catch (error) { addMessage("assistant", setError(error)); }
  finally { setBusy(false); }
});
$("runHandyButton").addEventListener("click", async () => {
  if (busy) return;
  setBusy(true);
  $("handyResult").classList.add("hidden");
  handyResult = null;
  $("applyAnswersButton").disabled = true;
  try {
    pageContext = await requestPageAccess();
    $("pageLabel").textContent = pageContext.title || pageContext.url;
    const result = await callBackground("EDITH_HANDY", { pageContext });
    handyResult = result;
    showHandyResult(result);
  } catch (error) { setError(error); showHandyError(error.message || String(error)); }
  finally { setBusy(false); }
});
function showHandyResult(result) {
  $("handyResult").classList.remove("hidden");
  $("handySummary").textContent = result.summary || "Opdracht geanalyseerd";
  $("handyExplanation").textContent = result.explanation || "Geen uitleg ontvangen.";
  $("answerCount").textContent = result.answers.length + " velden";
  $("answerList").replaceChildren();
  result.answers.forEach((answer) => {
    const item = document.createElement("article");
    item.className = "answer-item";
    const title = document.createElement("strong");
    title.textContent = "Antwoordveld " + (answer.fieldIndex + 1);
    const value = document.createElement("p");
    value.textContent = answer.value;
    item.append(title, value);
    if (answer.reason) {
      const reason = document.createElement("p");
      reason.textContent = answer.reason;
      reason.style.color = "#91a1b9";
      item.appendChild(reason);
    }
    $("answerList").appendChild(item);
  });
  $("applyAnswersButton").disabled = result.answers.length === 0;
}
function showHandyError(message) {
  $("handyResult").classList.remove("hidden");
  $("handySummary").textContent = "Niet gelukt";
  $("handyExplanation").textContent = message;
  $("answerCount").textContent = "Fout";
  $("answerList").replaceChildren();
}
$("applyAnswersButton").addEventListener("click", async () => {
  if (!handyResult || busy || !handyResult.answers.length) return;
  setBusy(true);
  try {
    const result = await callBackground("EDITH_APPLY_ANSWERS", {
      tabId: handyResult.tabId, fingerprint: handyResult.fingerprint, answers: handyResult.answers
    });
    $("handyExplanation").textContent += "\n\nKlaar: " + result.filled + " veld(en) ingevuld." +
      (result.skipped && result.skipped.length ? " Overgeslagen: " + result.skipped.length + "." : "");
    $("applyAnswersButton").disabled = true;
  } catch (error) { $("handyExplanation").textContent += "\n\n" + setError(error); }
  finally { setBusy(false); }
});
$("provider").addEventListener("change", () => {
  const defaults = { openai: "gpt-4o-mini", gemini: "gemini-3.1-flash-lite", claude: "claude-sonnet-4-20250514" };
  $("model").value = defaults[$("provider").value];
});
$("settingsForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const feedback = $("settingsFeedback");
  feedback.classList.remove("error");
  feedback.textContent = "Opslaan...";
  try {
    await callBackground("EDITH_SAVE_SETTINGS", {
      settings: { provider: $("provider").value, model: $("model").value.trim(), apiKey: $("apiKey").value }
    });
    $("apiKey").value = "";
    await loadSettings();
    feedback.textContent = "Instellingen opgeslagen.";
  } catch (error) { feedback.textContent = setError(error); feedback.classList.add("error"); }
});
$("testButton").addEventListener("click", async () => {
  const feedback = $("settingsFeedback");
  feedback.classList.remove("error");
  feedback.textContent = "Verbinding testen...";
  setBusy(true);
  try {
    const result = await callBackground("EDITH_TEST_CONNECTION");
    feedback.textContent = result.message || "Verbinding geslaagd.";
  } catch (error) { feedback.textContent = setError(error); feedback.classList.add("error"); }
  finally { setBusy(false); }
});
$("clearKeyButton").addEventListener("click", async () => {
  const feedback = $("settingsFeedback");
  feedback.classList.remove("error");
  try {
    await callBackground("EDITH_CLEAR_KEY");
    await loadSettings();
    feedback.textContent = "API-key gewist.";
  } catch (error) { feedback.textContent = setError(error); feedback.classList.add("error"); }
});
async function loadSettings() {
  const settings = await callBackground("EDITH_GET_SETTINGS");
  $("provider").value = settings.provider;
  $("model").value = settings.model;
  $("providerBadge").textContent = settings.hasApiKey ? settings.provider.toUpperCase() + " · key actief" : "Geen AI gekoppeld";
}
loadSettings().catch((error) => { $("providerBadge").textContent = setError(error); });