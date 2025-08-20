"use client"
import { Button } from "@/components/ui/button";


const IntegrationsTab = () => {

    const handleMobbexConnect = async () => {
        /* const data = JSON.stringify({
            "return_url": "mobbex.com/return/devconnect"
        });

        const xhr = new XMLHttpRequest();
        xhr.withCredentials = true;

        xhr.addEventListener("readystatechange", function () {
            if (this.readyState === 4) {
                console.log(this.responseText);
            }
        });

        xhr.open("POST", "https://api.mobbex.com/p/developer/connect");
        xhr.setRequestHeader("x-api-key", "zJ8LFTBX6Ba8D611e9io13fDZAwj0QmKO1Hn1yIj");
        xhr.setRequestHeader("Content-Type", "application/json");

        xhr.send(data); */
        const response = await fetch("https://api.mobbex.com/p/developer/connect", {
            method: "POST",
            body: JSON.stringify({
                "return_url": "https://mobbex.com/return/devconnect"
            }),
            headers: {
                "x-api-key": "zJ8LFTBX6Ba8D611e9io13fDZAwj0QmKO1Hn1yIj",
                "Content-Type": "application/json"
            }
        });
        const data = await response.text();
        console.log(response.status, data);
    }

    return (
        <div className="h-full overflow-y-auto">
            <Button onClick={handleMobbexConnect}>
                Mobbex
            </Button>
        </div>
    )
}
export default IntegrationsTab