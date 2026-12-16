import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "tech.cyberwrath.tasks",
  appName: "CyberWrath Tasks",
  webDir: "out",
  server: {
    androidScheme: "http",
    cleartext: true,
  },
};

export default config;
