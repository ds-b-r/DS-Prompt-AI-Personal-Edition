/* ==========================================================
   DS PROMPT AI — MODO DE VOZ
   Fala → texto no chat → prompt. O microfone fica desligado
   enquanto a IA cria o prompt.
   ========================================================== */
(() => {
  "use strict";

  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const $ = id => document.getElementById(id);
  const screen = $("voiceScreen");
  const openButton = $("voiceOpen");

  if (!screen?.showModal || !openButton) return;

  const art = name => `assets/mascote/${name}.png`;
  const STATES = {
    idle:      { art: ["pensativo"], title: "Toque no microfone para falar" },
    listening: { art: ["pensativo"], title: "Estou ouvindo" },
    hearing:   { art: ["reformulando"], title: "Anotando sua ideia" },
    thinking:  { art: ["criando", "analisando"], title: "Criando seu prompt" },
    done:      { art: [], title: "Prompt pronto" },
    reply:     { art: ["reformulando"], title: "A IA respondeu" },
    error:     { art: ["voz_triste"], title: "Não deu certo" }
  };

  let recognition = null;
  let state = "idle";
  let prompt = "";
  let swap = 0;
  let session = 0;

  function setState(name, detail = "") {
    state = name;
    screen.dataset.state = name;
    $("voiceTitle").textContent = STATES[name].title;
    $("voiceText").textContent = detail;

    clearInterval(swap);
    const frames = STATES[name].art;
    let index = 0;

    if (frames.length) $("voiceArt").src = art(frames[0]);

    if (frames.length > 1) {
      swap = setInterval(() => {
        index = (index + 1) % frames.length;
        $("voiceArt").src = art(frames[index]);
      }, 2200);
    }

    const mic = $("voiceMic");
    mic.disabled = name === "thinking" || !Recognition;
    mic.setAttribute("aria-label",
      name === "thinking" ? "Microfone desligado" :
      name === "listening" || name === "hearing" ? "Parar de ouvir" : "Falar");
  }

  function stopListening() {
    if (!recognition) return;

    const current = recognition;
    recognition = null;
    current.onresult = current.onerror = current.onend = null;
    current.abort();
  }

  function listen() {
    const input = $("userInput");

    if (!Recognition) {
      setState("error", "Este navegador não reconhece voz. Abra o site no Google Chrome.");
      return;
    }

    if (App.sending) {
      wait();
      return;
    }

    stopListening();

    const draft = input.value.trim();
    let heard = "";
    let failed = "";

    recognition = new Recognition();
    recognition.lang = "pt-BR";
    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onresult = event => {
      heard = Array.from(event.results, result => result[0].transcript).join("").trim();
      setState("hearing", heard);
      input.value = [draft, heard].filter(Boolean).join(" ");
      App.updateComposer();
    };

    recognition.onerror = event => {
      failed = event.error;
    };

    recognition.onend = () => {
      recognition = null;

      if (heard) {
        send();
      } else if (failed === "not-allowed" || failed === "service-not-allowed") {
        setState("error", "O microfone está bloqueado. Toque no cadeado ao lado do endereço e permita o microfone.");
      } else if (failed === "network") {
        setState("error", "O reconhecimento de voz precisa de internet.");
      } else {
        setState("idle", "Não ouvi nada. Tente de novo.");
      }
    };

    setState("listening", "Fale o que você quer no prompt.");

    try {
      recognition.start();
    } catch {
      recognition = null;
      setState("error", "Não consegui ligar o microfone. Tente de novo.");
    }
  }

  // espera um pedido que já estava em andamento
  function wait() {
    setState("thinking", "Microfone desligado enquanto eu trabalho.");
    const current = session;
    const timer = setInterval(() => {
      if (current !== session) return clearInterval(timer);
      if (App.sending) return;
      clearInterval(timer);
      finish();
    }, 300);
  }

  async function send() {
    const current = session;
    const text = $("userInput").value.trim();

    setState("thinking", text);
    await App.sendMessage();

    if (current === session && screen.open) finish();
  }

  function finish() {
    const last = App.messages[App.messages.length - 1];

    if (!last || last.role !== "assistant") {
      setState("idle");
    } else if (App.isError(last)) {
      setState("error", last.content);
    } else if (last.prompt) {
      prompt = last.prompt;
      setState("done", "Toque na plaquinha para copiar.");
    } else {
      setState("reply", last.content);
    }
  }

  openButton.addEventListener("click", () => {
    session += 1;
    document.activeElement?.blur();
    screen.showModal();
    listen();
  });

  screen.addEventListener("close", () => {
    session += 1;
    clearInterval(swap);
    stopListening();
  });

  $("voiceClose").addEventListener("click", () => screen.close());

  $("voiceMic").addEventListener("click", () => {
    if (state === "listening" || state === "hearing") {
      recognition?.stop();
    } else {
      listen();
    }
  });

  $("voicePlaque").addEventListener("click", event => {
    App.copyText(prompt, event.currentTarget);
  });

  // saiu do app: desliga o microfone
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && recognition) {
      stopListening();
      setState("idle");
    }
  });
})();
