const Memory = {
  PREFIX: "ds_prompt_ai_personal_",
  MAX_MESSAGES: 100,
  MAX_STORAGE_SIZE: 4000000,

  getKey(name) {
    return this.PREFIX + name;
  },

  get(name, fallback = null) {
    try {
      const value = localStorage.getItem(this.getKey(name));

      if (value === null) return fallback;

      return JSON.parse(value);
    } catch (error) {
      console.error("Memory read error:", error);
      return fallback;
    }
  },

  set(name, value) {
    try {
      const serialized = JSON.stringify(value);

      if (serialized.length > this.MAX_STORAGE_SIZE) {
        console.warn("Memory: limite de armazenamento atingido.");
        return false;
      }

      localStorage.setItem(this.getKey(name), serialized);
      return true;

    } catch (error) {
      console.error("Memory save error:", error);

      // Tenta liberar espaço removendo mensagens antigas.
      if (error.name === "QuotaExceededError") {
        this.reduceMessageHistory();

        try {
          localStorage.setItem(
            this.getKey(name),
            JSON.stringify(value)
          );

          return true;
        } catch (retryError) {
          console.error("Memory retry failed:", retryError);
        }
      }

      return false;
    }
  },

  remove(name) {
    try {
      localStorage.removeItem(this.getKey(name));
      return true;
    } catch (error) {
      console.error("Memory delete error:", error);
      return false;
    }
  },

  normalizeMessage(message) {
    if (
      !message ||
      !["user", "assistant"].includes(message.role) ||
      typeof message.content !== "string"
    ) {
      return null;
    }

    return {
      role: message.role,
      content: message.content,
      // guarda o "Prompt final" para ele continuar depois de recarregar
      ...(typeof message.prompt === "string" && message.prompt
        ? { prompt: message.prompt }
        : {}),
      timestamp: Number(message.timestamp) || Date.now()
    };
  },

  MAX_CHATS: 40,
  activeId: null,

  getChats() {
    let chats = this.get("chats", null);

    // primeira vez: a conversa que já existia vira a primeira da lista
    if (!Array.isArray(chats)) {
      const old = this.get("messages", []);
      chats = Array.isArray(old) && old.length ? [this.makeChat(old)] : [];

      if (this.set("chats", chats)) {
        this.set("activeId", chats[0]?.id || null);
        this.remove("messages");
      }
    }

    return chats;
  },

  makeChat(messages, id) {
    const first = messages.find(item => item.role === "user")?.content || "Conversa";

    return {
      id: id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: first.replace(/\s+/g, " ").trim().slice(0, 48),
      updated: Date.now(),
      messages
    };
  },

  getActiveId() {
    if (this.activeId === null) {
      this.getChats();
      this.activeId = this.get("activeId", null) || "";
    }

    return this.activeId;
  },

  setActive(id) {
    this.activeId = id || "";
    this.set("activeId", this.activeId);
  },

  getMessages() {
    const chat = this.getChats().find(item => item.id === this.getActiveId());

    return (chat?.messages || [])
      .map(message => this.normalizeMessage(message))
      .filter(Boolean)
      .slice(-this.MAX_MESSAGES);
  },

  saveMessages(messages) {
    if (!Array.isArray(messages)) return false;

    const valid = messages
      .map(message => this.normalizeMessage(message))
      .filter(Boolean)
      .slice(-this.MAX_MESSAGES);

    if (!valid.length) return false;

    const chat = this.makeChat(valid, this.getActiveId());
    const saved = this.getChats().find(item => item.id === chat.id);

    if (saved?.renamed) {
      chat.title = saved.title;
      chat.renamed = true;
    }
    const chats = [chat, ...this.getChats().filter(item => item.id !== chat.id)]
      .slice(0, this.MAX_CHATS);

    // sem espaço: descarta as conversas mais antigas
    while (chats.length > 1 && JSON.stringify(chats).length > this.MAX_STORAGE_SIZE) {
      chats.pop();
    }

    this.setActive(chat.id);
    return this.set("chats", chats);
  },

  renameChat(id, title) {
    const chats = this.getChats();
    const chat = chats.find(item => item.id === id);
    const name = String(title || "").trim().slice(0, 48);

    if (!chat || !name) return;

    chat.title = name;
    chat.renamed = true;
    this.set("chats", chats);
  },

  deleteChat(id) {
    this.set("chats", this.getChats().filter(item => item.id !== id));

    if (id === this.getActiveId()) this.setActive("");
  },

  reduceMessageHistory() {
    try {
      const messages = this.getMessages();

      if (messages.length > 10) {
        this.saveMessages(messages.slice(-10));
      }
    } catch (error) {
      console.error("Memory reduction error:", error);
    }
  },

  getSettings() {
    return this.get("settings", {
      mode: "quick",
      theme: "dark"
    });
  },

  saveSettings(settings) {
    const current = this.getSettings();

    return this.set("settings", {
      ...current,
      ...settings
    });
  },

  getProjects() {
    const projects = this.get("projects", []);
    return Array.isArray(projects) ? projects : [];
  },

  saveProjects(projects) {
    if (!Array.isArray(projects)) return false;
    return this.set("projects", projects);
  },

  getLearning() {
    const learning = this.get("learning", []);
    return Array.isArray(learning) ? learning : [];
  },

  saveLearning(data) {
    if (!Array.isArray(data)) return false;
    return this.set("learning", data);
  },

  clearAll() {
    try {
      const keys = [];

      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);

        if (key && key.startsWith(this.PREFIX)) {
          keys.push(key);
        }
      }

      keys.forEach(key => localStorage.removeItem(key));

      return true;

    } catch (error) {
      console.error("Memory clear error:", error);
      return false;
    }
  },

  getStorageInfo() {
    let total = 0;
    let items = 0;

    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);

        if (key && key.startsWith(this.PREFIX)) {
          total += (localStorage.getItem(key) || "").length;
          items++;
        }
      }

      return {
        available: true,
        characters: total,
        items,
        approximateKB: Math.round(total / 1024)
      };

    } catch (error) {
      return {
        available: false,
        error: error.message
      };
    }
  }
};

window.Memory = Memory;
