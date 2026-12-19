// resources/js/plugins/vuetify.js
import "vuetify/styles"; // Framework layout grids mount natively here
import "vuetify/dist/vuetify-labs.css";
import "@mdi/font/css/materialdesignicons.css";
import { createVuetify } from "vuetify";
import { VSheet } from "vuetify/components/VSheet";

import { createVueI18nAdapter } from "vuetify/locale/adapters/vue-i18n";
import { useI18n } from "vue-i18n";
import {
  en as vuetifyEn,
  fi as vuetifyFi,
  es as vuetifyEs,
  fr as vuetifyFr,
  de as vuetifyDe,
  hu as vuetifyHu,
} from "vuetify/locale";
import i18n from "./i18n";

i18n.global.mergeLocaleMessage("en", { $vuetify: vuetifyEn });
i18n.global.mergeLocaleMessage("fi", { $vuetify: vuetifyFi });
i18n.global.mergeLocaleMessage("es", { $vuetify: vuetifyEs });
i18n.global.mergeLocaleMessage("fr", { $vuetify: vuetifyFr });
i18n.global.mergeLocaleMessage("de", { $vuetify: vuetifyDe });
i18n.global.mergeLocaleMessage("hu", { $vuetify: vuetifyHu });

// ─── REUSABLE INPUT CONFIGURATION GROUP ───
const sharedInputDefaults = {
  hideDetails: "auto", // Hides bottom spacing unless an active error shows
  variant: "outlined", // Gives fields a crisp border frame
  density: "comfortable", // Maximizes input height and breathing room
  persistentPlaceholder: true, // Keeps placeholder text always visible on empty fields
};

// ─── SHARED LIGHT THEME TOKENS ───
const BASE_LIGHT_COLORS = {
  secondary: "#757575", // Neutral gray for secondary layout actions
  surface: "#ffffff", // Solid white for cards and input backgrounds
  background: "#f1f5f9", // Modern light slate gray page background canvas
  success: "#4caf50", // Bright material green for toggle checkmarks
  warning: "#ff9800", // Vivid orange for incomplete rows
  error: "#f44336", // Scarlet red for destructive alerts/deletes
  "on-primary": "#ffffff",
  "on-info": "#ffffff", // Forces text to white inside solid consortium blue blocks
  "on-secondary": "#ffffff", // Forces text to white inside solid gray layout elements
  "on-success": "#ffffff",
  "on-warning": "#212121", // Forces dark charcoal text inside orange alerts for visibility
  "on-error": "#ffffff",
};

// ─── SHARED DARK THEME TOKENS ───
const BASE_DARK_COLORS = {
  secondary: "#94a3b8", // Muted slate gray for secondary layout actions
  surface: "#1e293b", // Slate-800 for cards, dialogs, and input backgrounds
  background: "#0f172a", // Slate-900 page background canvas
  success: "#4ade80", // High-contrast green for dark surfaces
  warning: "#fbbf24", // Warm amber for incomplete rows
  error: "#f87171", // Soft coral red for destructive alerts/deletes
  "on-primary": "#f8fafc",
  "on-info": "#f8fafc",
  "on-secondary": "#0f172a",
  "on-success": "#0f172a",
  "on-warning": "#0f172a",
  "on-error": "#0f172a",
};

const BASE_THEME_VARIABLES = {
  "font-family": "sans-serif",
};

export const CONSORTIUM_THEMES = [
  { id: "light", primary: "#0066a1", info: "#3686b4" },      // Default (6.15:1)
  { id: "dark", dark: true, primary: "#0c4a6e", info: "#0369a1" }, // Dark Midnight Blue
  { id: "crimson", primary: "#991b1b", info: "#b91c1c" },    // 8.31:1
  { id: "emerald", primary: "#0f6e56", info: "#2a8c73" },    // 6.20:1
  { id: "indigo", primary: "#3730a3", info: "#5550c4" },     // 9.93:1
  { id: "plum", primary: "#7a2048", info: "#9e3b67" },       // 9.87:1
  { id: "slate", primary: "#334155", info: "#52637a" },      // 10.35:1
  { id: "teal", primary: "#0e5a6d", info: "#1d748a" },       // 7.77:1
  { id: "terracotta", primary: "#9a3412", info: "#b45309" }, // 7.31:1
];

const BUILT_THEMES = Object.fromEntries(
  CONSORTIUM_THEMES.map(({ id, dark = false, primary, info }) => [
    id,
    {
      dark,
      colors: {
        ...(dark ? BASE_DARK_COLORS : BASE_LIGHT_COLORS),
        primary,
        info,
      },
      variables: BASE_THEME_VARIABLES,
    },
  ])
);


export default createVuetify({
  aliases: {
    CodeBlock: VSheet,
    SectionHeading: VSheet,
  },
  locale: {
    adapter: createVueI18nAdapter({ i18n, useI18n }),
  },

  // ─── NATIVE FRAMEWORK GLOBAL OVERRIDES ───
  defaults: {
    // ─── SHARED INPUT DEFAULTS SELECTION GROUP ───
    VAutocomplete: { ...sharedInputDefaults, class: "flex-grow-0" },
    VCheckbox: { ...sharedInputDefaults, color: "primary" },
    VCombobox: { ...sharedInputDefaults, class: "flex-grow-0" },
    VFileInput: { ...sharedInputDefaults },
    VNumberInput: { ...sharedInputDefaults },
    VRadio: { color: "primary" },
    VRadioGroup: { ...sharedInputDefaults, color: "primary" },
    VSelect: { ...sharedInputDefaults, class: "flex-grow-0" },
    VSwitch: {
      ...sharedInputDefaults,
      density: "compact",
      hideDetails: true,
      color: "primary",
      class: "flex-grow-0 px-1",
      style: "transform: scale(0.78); transform-origin: center;",
    },
    VTextarea: { ...sharedInputDefaults, clearable: true },
    VTextField: { ...sharedInputDefaults, clearable: true },

    // ─── FORM LAYOUT SPACING ───
    VForm: {
      VRow: {
        class: "mt-0 mb-1",
      },
      VCol: {
        class: "py-1",
      },
    },

    // ─── SYSTEM CORE COMPONENTS ───
    CodeBlock: {
      color: "grey-lighten-4",
      rounded: "lg",
      border: true,
      class: "pa-3",
    },
    SectionHeading: {
      tag: "h3",
      color: "transparent",
      class:
        "text-title-large font-weight-semibold text-primary mb-3 d-flex align-center",
    },
    VAlert: {
      variant: "tonal",
      rounded: "lg",
      closeIcon: "mdi-close-circle",
      VBtn: {
        color: undefined,
        variant: "text",
        rounded: "circle",
        size: "default",
        class: "opacity-100",
        VIcon: {
          size: 28,
          class: "opacity-100",
        },
      },
    },
    VAppBar: {
      color: "surface",
      flat: true,
      theme: "light",
      VBtn: {
        color: undefined,
        variant: undefined,
      },
    },
    VBtn: {
      class: "text-uppercase font-weight-medium text-darken-4",
      rounded: "md",
      variant: "tonal",
      color: "primary",
      ripple: false,
      ariaLabel: "Action button",
    },
    VCard: {
      rounded: "lg",
      elevation: 2,
    },
    VCardActions: {
      class: "px-5 pb-4 pt-3 justify-start",
    },
    VCardItem: {
      // Modal header strips stay solid dark blue and force inner text templates to pure white
      class: "bg-primary rounded-t px-5 py-3 text-white",
      VBtn: {
        variant: "text",
        color: "white",
        density: "comfortable",
      },
    },
    VCardSubtitle: {
      class: "pt-3 px-5",
    },
    VCardText: {
      class: "pt-3 px-5 pb-5", // Trims top padding below card/dialog headers while keeping side & bottom breathing room
    },
    VCardTitle: {
      color: "primary",
      class: "text-h6 font-weight-semibold pa-0",
    },
    VChip: {
      size: "small",
      variant: "tonal",
      color: "primary",
    },
    VDataTable: {
      hover: true,
      density: "comfortable",
      VBtn: {
        variant: "text",
        size: "small",
        density: "comfortable",
        rounded: "circle",
        color: undefined,
      },
      VIcon: {
        size: 20,
      },
    },
    VDialog: {
      maxWidth: "600px",
      scrollable: true,
    },
    VExpansionPanels: {
      variant: "accordion",
      rounded: "lg",
    },
    VExpansionPanelTitle: {
      class: "bg-info text-white font-weight-bold",
      style: "font-size: 1.35rem;",
    },
    VList: {
      density: "compact",
      border: true,
      rounded: "lg",
      class: "py-0",
    },
    VProgressCircular: {
      color: "primary",
    },
    VTabs: {
      color: "primary",
      bgColor: "surface",
      class: "border-b",
    },
    VTabsWindowItem: {
      transition: false,
      reverseTransition: false,
    },
    VToolbar: {
      color: "primary",
      class: "px-4",
      VBtn: {
        variant: "text",
        color: "white",
      },
    },
    VTooltip: {
      location: "top",
      openDelay: 300,
      closeOnContentClick: true,
      contentClass: "bg-primary text-white",
    },
  },

  theme: {
    defaultTheme: "light",
    themes: BUILT_THEMES,
  },
});
