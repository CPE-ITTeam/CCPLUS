// resources/js/stores/useAuthStore.js
import { defineStore } from "pinia";
import { useLocalStorage } from "@vueuse/core";
import axios from "axios";
import { setAppLocale, resetAppLocale } from "@/plugins/i18n.js";
import { CONSORTIUM_THEMES } from "@/plugins/vuetify.js";

export const useAuthStore = defineStore("useAuthStore", {
  state: () => ({
    isAuthenticated: false,
    ccp_key: "",
    theme: "light",
    sessionTimeout: 120,
    user: { id: null, name: "", inst_id: null, fiscalYr: "" },
    roles: [],
    adminInsts: [],
    adminGroups: [],
    token: useLocalStorage("user-token", null),
    authErrorMessage: null,
    authSuccessMessage: null,
  }),

  persist: {
    storage: sessionStorage,
  },

  getters: {
    is_serveradmin: (state) => {
      return (
        state.isAuthenticated &&
        state.roles.some((r) => r.name === "ServerAdmin")
      );
    },
    is_conso_admin: (state) => {
      return (
        state.isAuthenticated &&
        state.roles.some(
          (r) =>
            r.name === "ServerAdmin" || (r.name === "Admin" && r.inst_id === 1),
        )
      );
    },
    is_group_admin: (state) => {
      return (
        state.isAuthenticated &&
        (state.roles.some(
          (r) =>
            r.name === "ServerAdmin" ||
            (r.name === "Admin" && (r.inst_id === 1 || r.group_id > 0)),
        ) ||
          state.roles.filter((r) => r.name === "Admin").length > 1)
      );
    },

    has_multi_inst: (state) => {
      if (!state.isAuthenticated) return false;
      if (
        state.roles.some(
          (r) =>
            r.name === "ServerAdmin" ||
            ((r.name === "Admin" || r.name === "Viewer") && r.inst_id === 1),
        )
      ) {
        return true;
      }
      if (state.roles.some((r) => r.group_id > 0)) {
        return true;
      }
      const distinctInsts = new Set(
        state.roles.map((r) => r.inst_id).filter((id) => id > 0),
      );
      return distinctInsts.size > 1;
    },

    is_admin: (state) => {
      return (
        state.isAuthenticated &&
        state.roles.some((r) => r.name === "Admin" || r.name === "ServerAdmin")
      );
    },
    user_inst_id: (state) => {
      return state.isAuthenticated ? state.user.inst_id : null;
    },
    user_FYMo: (state) => {
      return state.isAuthenticated ? state.user.fiscalYr : "";
    },
    user_FYmm: (state) => {
      return state.isAuthenticated && state.user?.fiscalYr
        ? new Date(Date.parse(state.user.fiscalYr + " 1, 2019")).getMonth() + 1
        : 1;
    },
    admin_insts: (state) => state.adminInsts,
    admin_groups: (state) => state.adminGroups,
  },

  actions: {
    // Direct login submission bridging backend validation parameters
    async login(credentials) {
      try {
        this.clearLoginError();
        const response = await axios.post("/api/login", {
          email: credentials.email,
          consortium: credentials.consortium,
          conso_id: credentials.conso_id,
          password: credentials.password,
        });

        if (response.data.success) {
          this.handleLoginSuccess(response.data.data);
        } else {
          this.setLoginError(
            response.data.message || "Unknown error during log in!",
          );
        }
      } catch (error) {
        this.setLoginError(
          error.response?.data?.message ||
            "Server authentication connection failed.",
        );
      }
    },

    // Bridge alias resolving legacy template handler reference calls system-wide
    async logout() {
      try {
        await axios.get("/api/logout");
      } catch (error) {
        console.error("Remote session drop failed:", error);
      } finally {
        this.logoutStateClear();
      }
    },

    // Auth success responses update state and manage routing targets
    handleLoginSuccess(payload) {
      this.token = payload.token;
      this.user = { ...payload.user };
      this.roles = [...payload.roles];
      this.adminInsts = [...payload.adminInsts];
      this.adminGroups = [...payload.adminGroups];
      this.ccp_key = payload.consoKey || "con_template";
      this.theme = payload.theme || "light";
      this.sessionTimeout = Number(payload.sessionTimeout) || 120;
      if (payload.language) {
        setAppLocale(payload.language);
      }
      this.isAuthenticated = true;

      localStorage.setItem("user-token", this.token);
      this.authErrorMessage = null;
      this.authSuccessMessage = null;

      this.router.push({ name: "AccountDashboard" });
    },

    clearToken() {
      this.token = null;
      this.ccp_key = "";
      this.theme = "light";
      this.sessionTimeout = 120;
      this.user = { id: null, name: "", inst_id: null, fiscalYr: "" };
      this.roles = [];
      this.adminInsts = [];
      this.adminGroups = [];
      this.isAuthenticated = false;
      localStorage.removeItem("user-token");
      resetAppLocale();
    },

    setTheme(theme) {
      const validIds = CONSORTIUM_THEMES.map((t) => t.id);
      this.theme = validIds.includes(theme) ? theme : "light";
    },

    setSessionTimeout(minutes) {
      this.sessionTimeout = Number(minutes) || 120;
    },

    logoutStateClear() {
      this.clearToken();
      if (typeof this.router !== "undefined") {
        this.router.push({ name: "Login" });
      }
    },

    setConsoKey(ccp_key) {
      if (!this.is_serveradmin) return;
      this.ccp_key = ccp_key || "con_template";
    },
    setLoginError(message) {
      this.authErrorMessage = message;
    },
    clearLoginError() {
      this.authErrorMessage = null;
    },
    setSuccessMessage(message) {
      this.authSuccessMessage = message;
    },
    clearSuccessMessage() {
      this.authSuccessMessage = null;
    },

    // Core session context driver tracking active connection tenant databases
    // Core session context driver tracking active connection tenant databases
    async setConso(id, ccp_key, theme = null) {
      if (!this.is_serveradmin) return false;
      const targetKey = ccp_key || "con_template";
      const previousKey = this.ccp_key;

      try {
        const token = this.token || localStorage.getItem("user-token");
        const res = await axios.post(
          "/api/updateSession",
          { conso_id: id, ccp_key: targetKey },
          {
            headers: {
              Authorization: `Bearer ${token}`,
              "X-Tenant": previousKey,
              Accept: "application/json",
            },
            withCredentials: true,
          },
        );

        if (res?.data?.token) {
          this.token = res.data.token;
          localStorage.setItem("user-token", res.data.token);
        }
        if (res?.data?.user) {
          this.user = { ...res.data.user };
        }
        if (Array.isArray(res?.data?.roles)) {
          this.roles = [...res.data.roles];
        }
        if (Array.isArray(res?.data?.adminInsts)) {
          this.adminInsts = [...res.data.adminInsts];
        }
        if (Array.isArray(res?.data?.adminGroups)) {
          this.adminGroups = [...res.data.adminGroups];
        }

        this.ccp_key = targetKey;
        if (res?.data?.theme) {
          this.theme = res.data.theme;
        } else if (theme) {
          this.theme = theme;
        } else if (this.ccp_key === "con_template") {
          this.theme = "light";
        }
        if (res?.data?.sessionTimeout) {
          this.sessionTimeout = Number(res.data.sessionTimeout);
        }
        if (res?.data?.language) {
          setAppLocale(res.data.language);
        } else if (this.ccp_key === "con_template") {
          resetAppLocale();
        }
        return true;
      } catch (error) {
        console.error("Failed to update active tenant database scope:", error);
        return false;
      }
    },
  },
});
