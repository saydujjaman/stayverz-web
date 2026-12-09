import "server-only";

import { apiRequest } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { isApiError } from "@/lib/api/errors";
import { arrayOf, boolean, literal, nullable, number, object, parse, recordOf, string, unknownValue, type Validator } from "@/lib/api/schema";
import type { PlatformConfig, RemoteDictionary } from "@/types/platform";
import type { PlatformService } from "../contracts";

const configSchema: Validator<PlatformConfig> = object({
  languages: arrayOf(
    object({
      code: string,
      nativeName: string,
      englishName: string,
      direction: literal("ltr", "rtl"),
      dateLocale: string,
      numberLocale: string,
      enabled: boolean,
    }),
  ),
  defaultLanguage: string,
  theme: object({ tokens: recordOf(string), updatedAt: nullable(string) }),
  settings: object({ siteName: string, currency: literal("BDT"), timeZone: string, weekStartsOn: number, supportPhone: nullable(string) }),
  features: object({ aiAssistant: boolean, realtime: boolean, publicSeo: boolean }),
});

const dictionarySchema: Validator<RemoteDictionary> = object({ locale: string, version: string, messages: unknownValue });

const publicGet = (path: string) => apiRequest(path, { authenticated: false });

export const httpPlatformService: PlatformService = {
  async config() {
    return parse(configSchema, await publicGet(endpoints.platform.config));
  },
  async dictionary(locale) {
    try {
      return parse(dictionarySchema, await publicGet(endpoints.platform.dictionary(locale)));
    } catch (error) {
      if (isApiError(error) && error.code === "not_found") return null;
      throw error;
    }
  },
};
