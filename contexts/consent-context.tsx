"use client";

import { createContext, useContext, useEffect, useState } from "react";
import {
  clearConsentCookie,
  getConsentCookie,
  setConsentCookie,
} from "@/app/actions/consent";
import { logConsentEvent } from "@/app/actions/log-consent";

export type ConsentChoice = "accepted_all" | "essential_only" | null;

interface ConsentContextType {
  consent: ConsentChoice;
  setConsent: (choice: ConsentChoice) => Promise<void>;
  isLoading: boolean;
}

const ConsentContext = createContext<ConsentContextType | undefined>(undefined);

export function ConsentProvider({
  children,
  initialConsent,
}: {
  children: React.ReactNode;
  initialConsent?: ConsentChoice;
}) {
  const [consent, setConsentState] = useState<ConsentChoice>(
    initialConsent ?? null,
  );
  const [isLoading, setIsLoading] = useState(initialConsent === undefined);

  // Load consent from httpOnly cookie on mount if not already provided by Server Component
  useEffect(() => {
    if (initialConsent !== undefined) {
      setIsLoading(false);
      return;
    }

    async function loadConsent() {
      try {
        const consentData = await getConsentCookie();

        if (consentData) {
          setConsentState(consentData.consent);

          // Sync Google Consent Mode v2 & Meta Pixel consent immediately on mount
          if (typeof window !== "undefined") {
            const granted = consentData.consent === "accepted_all";
            if (window.gtag) {
              window.gtag("consent", "update", {
                analytics_storage: granted ? "granted" : "denied",
                ad_storage: granted ? "granted" : "denied",
                ad_user_data: granted ? "granted" : "denied",
                ad_personalization: granted ? "granted" : "denied",
              });
              // biome-ignore lint/suspicious/noExplicitAny: gtag ads_data_redaction boolean parameter
              window.gtag("set", "ads_data_redaction", !granted as any);
            }
            if (window.fbq) {
              window.fbq("consent", granted ? "grant" : "revoke");
            }
          }
        }
      } catch (error) {
        console.error("Error loading consent:", error);
      } finally {
        setIsLoading(false);
      }
    }

    loadConsent();
  }, [initialConsent]);

  // Save to httpOnly cookie when changed
  const setConsent = async (choice: ConsentChoice) => {
    setConsentState(choice);

    try {
      if (choice) {
        // Set the httpOnly cookie via Server Action
        await setConsentCookie(choice);

        // Log consent event for GDPR audit trail
        const userAgent =
          typeof navigator !== "undefined" ? navigator.userAgent : undefined;
        const logResult = await logConsentEvent(choice, userAgent);

        if (!logResult.success) {
          console.warn("Failed to log consent event:", logResult.error);
          // Don't block consent flow if logging fails
        }

        // Update Google Analytics consent mode
        if (typeof window !== "undefined" && window.gtag) {
          if (choice === "accepted_all") {
            window.gtag("consent", "update", {
              analytics_storage: "granted",
              ad_storage: "granted",
              ad_user_data: "granted",
              ad_personalization: "granted",
            });
            // biome-ignore lint/suspicious/noExplicitAny: gtag ads_data_redaction boolean parameter
            window.gtag("set", "ads_data_redaction", false as any);
          } else if (choice === "essential_only") {
            window.gtag("consent", "update", {
              analytics_storage: "denied",
              ad_storage: "denied",
              ad_user_data: "denied",
              ad_personalization: "denied",
            });
            // biome-ignore lint/suspicious/noExplicitAny: gtag ads_data_redaction boolean parameter
            window.gtag("set", "ads_data_redaction", true as any);
          }
        }

        // Update Meta (Facebook) Pixel consent mode
        if (typeof window !== "undefined" && window.fbq) {
          if (choice === "accepted_all") {
            window.fbq("consent", "grant");
          } else {
            window.fbq("consent", "revoke");
          }
        }
      } else {
        // Clear the cookie if consent is withdrawn
        await clearConsentCookie();

        // Deny all tracking
        if (typeof window !== "undefined" && window.gtag) {
          window.gtag("consent", "update", {
            analytics_storage: "denied",
            ad_storage: "denied",
            ad_user_data: "denied",
            ad_personalization: "denied",
          });
        }

        // Revoke Meta Pixel consent
        if (typeof window !== "undefined" && window.fbq) {
          window.fbq("consent", "revoke");
        }
      }
    } catch (error) {
      console.error("Error setting consent:", error);
    }
  };

  return (
    <ConsentContext.Provider value={{ consent, setConsent, isLoading }}>
      {children}
    </ConsentContext.Provider>
  );
}

export function useConsent() {
  const context = useContext(ConsentContext);
  if (!context) {
    throw new Error("useConsent must be used within ConsentProvider");
  }
  return context;
}
