import { useState, useEffect } from "react";
import { loadConnectAndInitialize, StripeConnectInstance } from "@stripe/connect-js";

export const useStripeConnect = (connectedAccountId: string) => {
    const [stripeConnectInstance, setStripeConnectInstance] = useState<StripeConnectInstance | undefined>();

    useEffect(() => {
        if (connectedAccountId) {
            const fetchClientSecret = async () => {
                const response = await fetch("/api/account_session", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        account: connectedAccountId,
                    }),
                });

                if (!response.ok) {
                    // Handle errors on the client side here
                    const { error } = await response.json();
                    throw ("An error occurred: " + error);
                } else {
                    const { client_secret: clientSecret } = await response.json();
                    return clientSecret;
                }
            };

            setStripeConnectInstance(
                loadConnectAndInitialize({
                    fetchClientSecret,
                    publishableKey: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!,
                    appearance: {
                        overlays: "dialog",
                        variables: {
                            colorPrimary: "#635BFF"
                        }
                    }
                })
            );
        }
    }, [connectedAccountId]);

    return stripeConnectInstance;
};

export default useStripeConnect;