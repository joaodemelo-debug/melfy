import { pushSubject } from "./push-vapid.ts";

Deno.test("iPhone usa o endereço público Melfy como remetente", () => {
  if (pushSubject("https://web.push.apple.com/test-device", "mailto:test@example.org") !== "https://melfy.lovable.app") {
    throw new Error("O remetente Apple deve ser o endereço público Melfy.");
  }
});

Deno.test("outros serviços mantêm a identificação configurada", () => {
  const subject = "mailto:test@example.org";
  for (const endpoint of ["https://fcm.googleapis.com/test-device", "https://web.push.apple.com.example.org/device"]) {
    if (pushSubject(endpoint, subject) !== subject) throw new Error("Remetente alterado fora da Apple.");
  }
});