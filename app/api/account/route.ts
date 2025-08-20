import { stripe } from "@/utils/stripe";
import { NextApiRequest, NextApiResponse } from "next";
import { NextResponse } from "next/server";

export async function POST(_req: NextApiRequest, res: NextResponse) {

    try {
        const account = await stripe.accounts.create({
            /* 
            controller: {
                stripe_dashboard: {
                    type: "express",
                },
                fees: {
                    payer: "application"
                },
                losses: {
                    payments: "application"
                },
            },
            */
            type: "express",
            country: "US",
            email: "test@test.com",
            capabilities: {
                card_payments: {
                    requested: true,
                },
                transfers : {
                    requested: true,
                }
            },
        });

        return NextResponse.json({ account: account.id });
    } catch (error) {
        console.error('An error occurred when calling the Stripe API to create an account:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}