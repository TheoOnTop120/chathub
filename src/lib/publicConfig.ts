export interface PublicConfig {
  siteName: string;
  ownerName: string;
  contactEmail: string;
  postalAddress: string;
  hostName: string;
  hostAddress: string;
  dataLocation: string;
}

const defaultConfig: PublicConfig = {
  siteName: "ChatHub",
  ownerName: "Informations légales non renseignées",
  contactEmail: "",
  postalAddress: "",
  hostName: "Auto-hébergement",
  hostAddress: "",
  dataLocation: "Dans le navigateur de l'utilisateur (localStorage)",
};

let configPromise: Promise<PublicConfig> | null = null;

/** Configuration publique lue au runtime : modifiable sans reconstruire l'image Docker. */
export function loadPublicConfig(): Promise<PublicConfig> {
  if (!configPromise) {
    configPromise = fetch("/config.json")
      .then((response) => (response.ok ? response.json() : null))
      .then((raw: unknown) => {
        if (!raw || typeof raw !== "object") return defaultConfig;
        const value = raw as Partial<PublicConfig>;
        const merged = { ...defaultConfig };
        for (const key of Object.keys(defaultConfig) as Array<keyof PublicConfig>) {
          if (typeof value[key] === "string") merged[key] = value[key] as string;
        }
        return merged;
      })
      .catch(() => defaultConfig);
  }
  return configPromise;
}
