import { useEffect, useState } from "react";
import {
  Bell,
  BellOff,
  Clock3,
  Monitor,
  Plus,
  PlusSquare,
  Send,
  Share,
  Smartphone,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentUser } from "@/lib/data";
import { detectIOS, detectIOSNonSafari, detectStandalone } from "@/lib/pwa";

type Preferences = {
  daily_reminders_enabled: boolean;
  daily_times: string[];
  fixed_bills_reminders: boolean;
};

const DEFAULTS: Preferences = {
  daily_reminders_enabled: true,
  daily_times: ["12:30", "20:00"],
  fixed_bills_reminders: true,
};

const VAPID_KEY = (import.meta as ImportMeta & { env: Record<string, string | undefined> }).env[
  "VITE_VAPID_PUBLIC_KEY"
];

function decodeKey(value: string): Uint8Array<ArrayBuffer> {
  const padded = value + "=".repeat((4 - (value.length % 4)) % 4);
  const raw = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) {
    bytes[i] = raw.charCodeAt(i);
  }
  return bytes;
}

function keysMatch(a: ArrayBuffer | null | undefined, b: Uint8Array): boolean {
  if (!a) return false;
  const view = new Uint8Array(a);
  if (view.length !== b.length) return false;
  for (let i = 0; i < view.length; i++) {
    if (view[i] !== b[i]) return false;
  }
  return true;
}

function deviceType(): "mobile" | "desktop" {
  return typeof navigator !== "undefined" &&
    (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1))
    ? "mobile"
    : "desktop";
}

function supportsWebPush(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "Notification" in window &&
    "PushManager" in window
  );
}

async function getReadyRegistration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration("/sw.js");
  const registration =
    existing ?? (await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }));
  void registration.update().catch(() => undefined);

  if (registration.active) return registration;

  await new Promise<void>((resolve, reject) => {
    const sw = registration.installing ?? registration.waiting;
    if (!sw) {
      resolve();
      return;
    }
    const timer = window.setTimeout(() => {
      reject(new Error("O serviço de notificações demorou demasiado a iniciar. Recarregue a app."));
    }, 8000);
    const onStateChange = () => {
      if (sw.state === "activated") {
        window.clearTimeout(timer);
        sw.removeEventListener("statechange", onStateChange);
        resolve();
      } else if (sw.state === "redundant") {
        window.clearTimeout(timer);
        sw.removeEventListener("statechange", onStateChange);
        reject(new Error("Não foi possível ativar o serviço de notificações."));
      }
    };
    sw.addEventListener("statechange", onStateChange);
  });

  return registration;
}

export function NotificationSettings() {
  const { data: user } = useCurrentUser();
  const [prefs, setPrefs] = useState<Preferences>(DEFAULTS);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [deviceSubscribed, setDeviceSubscribed] = useState(false);
  const [currentEndpoint, setCurrentEndpoint] = useState<string | null>(null);
  const [totalDevices, setTotalDevices] = useState(0);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIOSNonSafari, setIsIOSNonSafari] = useState(false);
  const [isMobileDevice, setIsMobileDevice] = useState(false);
  const [pushSupported, setPushSupported] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const userId = user?.id;

  useEffect(() => {
    setIsIOS(detectIOS());
    setIsStandalone(detectStandalone());
    setIsIOSNonSafari(detectIOSNonSafari());
    setIsMobileDevice(deviceType() === "mobile");
    setPushSupported(supportsWebPush());
    if (typeof window !== "undefined" && "Notification" in window) {
      setPermission(Notification.permission);
    }
  }, []);

  useEffect(() => {
    if (!userId) return;
    let alive = true;

    (async () => {
      const [{ data, error }, { data: pushRows }] = await Promise.all([
        supabase.from("notification_preferences").select("*").eq("user_id", userId).maybeSingle(),
        supabase.from("push_subscriptions").select("id, endpoint").eq("user_id", userId),
      ]);

      if (!alive) return;
      if (error) {
        toast.error("Não foi possível carregar as preferências de notificações.");
      }
      if (data) {
        setPrefs({
          daily_reminders_enabled: data.daily_reminders_enabled,
          daily_times: data.daily_times?.length ? data.daily_times : DEFAULTS.daily_times,
          fixed_bills_reminders: data.fixed_bills_reminders,
        });
      }

      const rows = pushRows ?? [];
      setTotalDevices(rows.length);

      let localEndpoint: string | null = null;
      let isThisDeviceSynced = false;

      if (supportsWebPush()) {
        try {
          const registration = await navigator.serviceWorker.getRegistration("/sw.js");
          const subscription = await registration?.pushManager?.getSubscription();
          if (subscription) {
            const keyMatches =
              !VAPID_KEY ||
              keysMatch(subscription.options?.applicationServerKey, decodeKey(VAPID_KEY));
            localEndpoint = subscription.endpoint;
            isThisDeviceSynced = rows.some((row) => row.endpoint === subscription.endpoint);

            // Auto-sync this device if permission is already granted with a valid VAPID key
            if (!isThisDeviceSynced && keyMatches && Notification.permission === "granted") {
              const json = subscription.toJSON();
              if (json.endpoint && json.keys?.["p256dh"] && json.keys?.["auth"]) {
                const { error: syncError } = await supabase.from("push_subscriptions").upsert(
                  {
                    user_id: userId,
                    endpoint: json.endpoint,
                    p256dh: json.keys["p256dh"],
                    auth: json.keys["auth"],
                    device_type: deviceType(),
                    updated_at: new Date().toISOString(),
                  },
                  { onConflict: "user_id,endpoint" },
                );
                if (!syncError) {
                  isThisDeviceSynced = true;
                  setTotalDevices((count) => count + 1);
                }
              }
            }
          }
        } catch {
          // Leave deviceSubscribed false if browser API rejects in restricted context
        }
      }

      if (!alive) return;
      setCurrentEndpoint(localEndpoint);
      setDeviceSubscribed(isThisDeviceSynced);
      if (typeof window !== "undefined" && "Notification" in window) {
        setPermission(Notification.permission);
      }
      setLoading(false);
    })();

    return () => {
      alive = false;
    };
  }, [userId]);

  useEffect(() => {
    if (!userId || typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;

    const handleMessage = (event: MessageEvent) => {
      const data = event.data as {
        type?: string;
        oldEndpoint?: string | null;
        subscription?: PushSubscriptionJSON;
      } | null;
      if (data?.type !== "melfy-push-subscription-changed" || !data.subscription) return;

      const next = data.subscription;
      if (!next.endpoint || !next.keys?.["p256dh"] || !next.keys?.["auth"]) return;

      void (async () => {
        if (data.oldEndpoint && data.oldEndpoint !== next.endpoint) {
          await supabase
            .from("push_subscriptions")
            .delete()
            .eq("user_id", userId)
            .eq("endpoint", data.oldEndpoint);
        }
        const { error } = await supabase.from("push_subscriptions").upsert(
          {
            user_id: userId,
            endpoint: next.endpoint!,
            p256dh: next.keys!["p256dh"]!,
            auth: next.keys!["auth"]!,
            device_type: deviceType(),
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id,endpoint" },
        );
        if (!error) {
          setCurrentEndpoint(next.endpoint!);
          setDeviceSubscribed(true);
        }
      })();
    };

    navigator.serviceWorker.addEventListener("message", handleMessage);
    return () => {
      navigator.serviceWorker.removeEventListener("message", handleMessage);
    };
  }, [userId]);

  async function save(next: Preferences) {
    if (!user) return;
    setPrefs(next);
    const { error } = await supabase.from("notification_preferences").upsert({
      user_id: user.id,
      ...next,
      loans_reminders: false,
      updated_at: new Date().toISOString(),
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Preferências guardadas.");
  }

  async function enablePush() {
    if (isIOS && !isStandalone) {
      toast.error(
        "No iPhone, adicione o Melfy ao Ecrã Principal e abra pelo ícone para ativar notificações.",
      );
      return;
    }
    if (!supportsWebPush()) {
      toast.error(
        "Este navegador não suporta notificações push. Atualize o sistema ou abra o Melfy a partir do Ecrã Principal.",
      );
      return;
    }
    if (!VAPID_KEY) {
      toast.error(
        "As notificações push ainda não estão configuradas no servidor (chave VAPID em falta).",
      );
      return;
    }

    setBusy(true);
    try {
      // IMPORTANT: On iOS Safari WebKit, Notification.requestPermission() MUST be called
      // before any await so it runs directly inside the user's tap gesture.
      let result: NotificationPermission = Notification.permission;
      if (result !== "granted") {
        result = await Notification.requestPermission();
      }
      setPermission(result);

      if (result !== "granted") {
        throw new Error(
          result === "denied"
            ? isIOS
              ? "Permissão bloqueada. Vá a Definições do iPhone → Notificações → Melfy e ative Permitir Notificações."
              : "Permissão bloqueada nas definições do navegador."
            : "Permissão de notificações não concedida.",
        );
      }

      const registration = await getReadyRegistration();
      if (!registration.pushManager) {
        throw new Error("O serviço de notificações push não está disponível neste dispositivo.");
      }

      const applicationServerKey = decodeKey(VAPID_KEY);
      let subscription = await registration.pushManager.getSubscription();

      // If an older subscription used a different VAPID key, replace it so APNs accepts pushes.
      if (
        subscription &&
        !keysMatch(subscription.options?.applicationServerKey, applicationServerKey)
      ) {
        const oldEndpoint = subscription.endpoint;
        await subscription.unsubscribe().catch(() => undefined);
        if (user) {
          await supabase
            .from("push_subscriptions")
            .delete()
            .eq("user_id", user.id)
            .eq("endpoint", oldEndpoint);
        }
        subscription = null;
      }

      if (!subscription) {
        try {
          subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey,
          });
        } catch (subErr) {
          // Retry once after clearing any stale subscription (common InvalidStateError on iOS).
          const stale = await registration.pushManager.getSubscription();
          if (stale) {
            await stale.unsubscribe().catch(() => undefined);
            subscription = await registration.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey,
            });
          } else {
            throw subErr;
          }
        }
      }

      const json = subscription.toJSON();
      if (!json.endpoint || !json.keys?.["p256dh"] || !json.keys?.["auth"] || !user) {
        throw new Error("Não foi possível obter os dados da subscrição deste dispositivo.");
      }

      const { error } = await supabase.from("push_subscriptions").upsert(
        {
          user_id: user.id,
          endpoint: json.endpoint,
          p256dh: json.keys["p256dh"],
          auth: json.keys["auth"],
          device_type: deviceType(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,endpoint" },
      );
      if (error) throw error;

      const wasSubscribed = deviceSubscribed;
      setCurrentEndpoint(json.endpoint);
      setDeviceSubscribed(true);
      if (!wasSubscribed) setTotalDevices((count) => count + 1);
      toast.success("Notificações ativadas neste dispositivo.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível ativar as notificações.");
    } finally {
      setBusy(false);
    }
  }

  async function disablePush() {
    setBusy(true);
    try {
      const registration = await navigator.serviceWorker.getRegistration("/sw.js");
      const subscription = await registration?.pushManager?.getSubscription();
      const endpoint = subscription?.endpoint ?? currentEndpoint;

      if (subscription) {
        await subscription.unsubscribe().catch(() => undefined);
      }
      if (endpoint && user) {
        const { error } = await supabase
          .from("push_subscriptions")
          .delete()
          .eq("user_id", user.id)
          .eq("endpoint", endpoint);
        if (error) throw error;
      }

      setCurrentEndpoint(null);
      setDeviceSubscribed(false);
      setTotalDevices((count) => Math.max(0, count - 1));
      toast.success("Notificações desativadas neste dispositivo.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível desativar.");
    } finally {
      setBusy(false);
    }
  }

  async function testLocalNotification() {
    if (isIOS && !isStandalone) {
      toast.error("No iPhone, abra o Melfy pelo ícone no Ecrã Principal para testar notificações.");
      return;
    }
    if (!supportsWebPush()) {
      toast.error("Este navegador não suporta notificações.");
      return;
    }

    setBusy(true);
    try {
      let result: NotificationPermission = Notification.permission;
      if (result !== "granted") {
        result = await Notification.requestPermission();
      }
      setPermission(result);
      if (result !== "granted") {
        throw new Error(
          isIOS
            ? "Permissão bloqueada. Vá a Definições do iPhone → Notificações → Melfy e ative Permitir Notificações."
            : "Permissão de notificações bloqueada no navegador.",
        );
      }

      const registration = await getReadyRegistration();
      const iconUrl = new URL("/pwa-192x192.png", window.location.origin).href;
      try {
        await registration.showNotification("Melfy — alerta local", {
          body: "Se vê este aviso, o seu iPhone está a permitir notificações do Melfy.",
          icon: iconUrl,
          tag: "melfy-local-test",
          data: { url: "/inicio" },
        });
      } catch {
        await registration.showNotification("Melfy — alerta local", {
          body: "Se vê este aviso, o seu iPhone está a permitir notificações do Melfy.",
          data: { url: "/inicio" },
        });
      }
      toast.success("Alerta local disparado. Confirme se apareceu no topo do ecrã.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível mostrar o alerta local.");
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("melfy-notifications", {
        body: {
          action: "test",
          ...(currentEndpoint ? { endpoint: currentEndpoint } : {}),
          ...(VAPID_KEY ? { publicKey: VAPID_KEY } : {}),
        },
      });
      if (error) {
        let serverMessage: string | null = null;
        const response = (error as { context?: Response }).context;
        if (response && typeof response.clone === "function") {
          try {
            const payload = (await response.clone().json()) as {
              error?: string;
              reasons?: string[];
            };
            serverMessage = payload.error || payload.reasons?.[0] || null;
          } catch {
            try {
              const text = await response.clone().text();
              if (text.trim()) serverMessage = text.trim().slice(0, 140);
            } catch {
              // Fall back to default error message
            }
          }
        }
        throw new Error(serverMessage || error.message || "Falha ao contactar o servidor de push.");
      }

      const result = data as {
        sent?: number;
        removed?: number;
        failed?: number;
        totalDevices?: number;
        errorStatuses?: number[];
        reasons?: string[];
        error?: string;
        mock?: boolean;
      } | null;

      if (result?.mock) {
        throw new Error(
          "Este ambiente está em modo de demonstração e não envia notificações push reais. Use 'Testar alerta no ecrã' ou abra a app publicada.",
        );
      }

      if (result?.error && (result.sent ?? 0) === 0) {
        throw new Error(result.error);
      }

      if (!result || (result.sent ?? 0) === 0) {
        if ((result?.removed ?? 0) > 0) {
          setDeviceSubscribed(false);
          setCurrentEndpoint(null);
          throw new Error(
            "A subscrição deste dispositivo expirou. Toque em 'Ativar notificações' para voltar a registar.",
          );
        }
        if ((result?.totalDevices ?? 0) === 0) {
          setDeviceSubscribed(false);
          throw new Error(
            "Este dispositivo ainda não está registado. Toque em 'Ativar notificações'.",
          );
        }
        const status = result?.errorStatuses?.[0];
        const reason = result?.reasons?.[0];
        if (
          status === 401 ||
          status === 403 ||
          reason === "BadJwtToken" ||
          reason === "VapidPkHashMismatch"
        ) {
          throw new Error(
            `Falha de autenticação com a Apple/push (${reason || status}). Confirme se as chaves VAPID do servidor correspondem às da app e volte a ativar.`,
          );
        }
        throw new Error(
          status || reason
            ? `O serviço de push recusou o envio (${[status, reason].filter(Boolean).join(" · ")}). Tente desativar e ativar novamente.`
            : "Não foi possível entregar a notificação neste dispositivo. Verifique as definições e tente novamente.",
        );
      }

      if ((result.failed ?? 0) > 0) {
        toast.warning(
          `Enviado para ${result.sent} dispositivo(s), mas falhou em ${result.failed}. Atualize a subscrição no iPhone.`,
        );
        return;
      }

      if (typeof result.totalDevices === "number") {
        toast.success(
          "O servidor da Apple/push aceitou o envio. Se não aparecer, verifique Foco/Não Incomodar e Definições → Notificações → Melfy.",
        );
      } else {
        toast.info(
          "Pedido enviado ao servidor. Se não receber no iPhone, confirme se a função de notificações do servidor está atualizada.",
        );
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao enviar a notificação de teste.");
    } finally {
      setBusy(false);
    }
  }

  const patch = (value: Partial<Preferences>) => void save({ ...prefs, ...value });
  const needsIOSInstall = isIOS && !isStandalone;
  const otherDevicesCount = Math.max(0, totalDevices - (deviceSubscribed ? 1 : 0));

  const statusText = needsIOSInstall
    ? "Instale no Ecrã Principal para ativar"
    : !pushSupported
      ? "Não suportado neste navegador"
      : permission === "denied"
        ? isIOS
          ? "Bloqueadas nas Definições do iPhone"
          : "Bloqueadas nas definições do navegador"
        : deviceSubscribed
          ? "Ativas neste dispositivo"
          : "Ainda não ativadas neste dispositivo";

  const statusSubtitle = needsIOSInstall
    ? "O iOS exige que a app esteja instalada no ecrã inicial para receber alertas push."
    : permission === "denied" && isIOS
      ? "Definições → Notificações → Melfy → Permitir Notificações."
      : otherDevicesCount > 0
        ? `Também ativo em ${otherDevicesCount} ${otherDevicesCount === 1 ? "outro dispositivo" : "outros dispositivos"}.`
        : "A autorização é específica para cada dispositivo.";

  return (
    <section className="melfy-glass-card space-y-5">
      <div className="flex items-start gap-3">
        <div className="grid size-11 shrink-0 place-items-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-control)] text-primary">
          <Bell className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-bold">Lembretes e Notificações</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Receba avisos do Melfy no telemóvel ou computador, mesmo quando a aplicação estiver
            fechada.
          </p>
        </div>
      </div>

      {needsIOSInstall && (
        <div className="space-y-3 rounded-2xl border border-[var(--grass-core)]/35 bg-[var(--accent-grass-soft)] p-4">
          <p className="text-sm font-bold text-foreground">
            Como ativar notificações no iPhone (iOS 16.4+)
          </p>
          {isIOSNonSafari && (
            <p className="text-xs font-medium text-amber-300">
              Abra este endereço no <strong>Safari</strong> primeiro para poder adicionar o Melfy ao
              Ecrã Principal.
            </p>
          )}
          <ol className="space-y-2.5 text-xs leading-relaxed text-foreground/90">
            <li className="flex items-start gap-2.5">
              <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-background/50 text-primary">
                <Share className="size-3.5" />
              </span>
              <span>
                <strong>1.</strong> Toque em <strong>Partilhar</strong> na barra inferior do Safari.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-background/50 text-primary">
                <PlusSquare className="size-3.5" />
              </span>
              <span>
                <strong>2.</strong> Selecione <strong>Adicionar ao Ecrã Principal</strong> e toque
                em <strong>Adicionar</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-background/50 text-primary">
                <Bell className="size-3.5" />
              </span>
              <span>
                <strong>3.</strong> Abra o <strong>Melfy</strong> pelo ícone no ecrã inicial e volte
                aqui para ativar as notificações.
              </span>
            </li>
          </ol>
        </div>
      )}

      <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-control)] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--border-hairline)] bg-background/50">
            {isMobileDevice ? (
              <Smartphone className="size-4 text-primary" />
            ) : (
              <Monitor className="size-4 text-primary" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold">{statusText}</p>
            <p className="text-xs text-muted-foreground">{statusSubtitle}</p>
          </div>
        </div>
        {!needsIOSInstall && (
          <Button
            variant={deviceSubscribed ? "outline" : "default"}
            disabled={busy || loading || !pushSupported}
            className="min-h-11 w-full rounded-full sm:w-auto"
            onClick={() => void (deviceSubscribed ? disablePush() : enablePush())}
          >
            {deviceSubscribed ? (
              <>
                <BellOff className="mr-2 size-4" /> Desativar neste dispositivo
              </>
            ) : (
              <>
                <Bell className="mr-2 size-4" /> Ativar notificações
              </>
            )}
          </Button>
        )}
      </div>

      <div className="space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="font-semibold">Lembrete diário de registo</h3>
            <p className="text-sm text-muted-foreground">
              Um incentivo para registar receitas e despesas.
            </p>
          </div>
          <input
            aria-label="Ativar lembrete diário"
            type="checkbox"
            className="mt-1 size-5 shrink-0 accent-primary"
            checked={prefs.daily_reminders_enabled}
            onChange={(e) => patch({ daily_reminders_enabled: e.target.checked })}
          />
        </div>
        <div className="space-y-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-control)] p-4">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Clock3 className="size-4 text-muted-foreground" /> Horários diários · Fuso horário de
            Moçambique
          </div>
          <div className="space-y-1">
            <Label htmlFor="daily-frequency">Frequência por dia</Label>
            <select
              id="daily-frequency"
              className="melfy-select"
              value={prefs.daily_times.length}
              disabled={!prefs.daily_reminders_enabled}
              onChange={(e) => {
                const count = Number(e.target.value);
                const defaults = ["12:30", "17:00", "20:00"];
                patch({
                  daily_times: defaults.slice(0, count).map((v, i) => prefs.daily_times[i] ?? v),
                });
              }}
            >
              <option value={1}>1 vez por dia</option>
              <option value={2}>2 vezes por dia</option>
              <option value={3}>3 vezes por dia</option>
            </select>
          </div>
          {prefs.daily_times.map((time, index) => (
            <div key={index} className="flex items-end gap-2">
              <div className="min-w-0 flex-1 space-y-1">
                <Label htmlFor={`daily-time-${index}`}>
                  {index === 0
                    ? "Primeiro lembrete"
                    : index === 1
                      ? "Segundo lembrete"
                      : "Terceiro lembrete"}
                </Label>
                <Input
                  id={`daily-time-${index}`}
                  type="time"
                  value={time}
                  disabled={!prefs.daily_reminders_enabled}
                  onChange={(e) => {
                    const daily_times = [...prefs.daily_times];
                    daily_times[index] = e.target.value;
                    patch({ daily_times });
                  }}
                />
              </div>
              {prefs.daily_times.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Remover horário"
                  disabled={!prefs.daily_reminders_enabled}
                  onClick={() =>
                    patch({ daily_times: prefs.daily_times.filter((_, i) => i !== index) })
                  }
                >
                  <Trash2 className="size-4" />
                </Button>
              )}
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-full"
            disabled={!prefs.daily_reminders_enabled || prefs.daily_times.length >= 3}
            onClick={() => patch({ daily_times: [...prefs.daily_times, "18:00"] })}
          >
            <Plus className="mr-2 size-4" /> Adicionar horário ({prefs.daily_times.length}/3)
          </Button>
        </div>
      </div>

      <div className="space-y-4 border-t border-[var(--border-hairline)] pt-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="font-semibold">Contas Fixas e Pagamentos</h3>
            <p className="text-sm text-muted-foreground">
              Avisos um dia antes e no próprio dia do vencimento.
            </p>
          </div>
          <input
            aria-label="Ativar lembretes de contas fixas"
            type="checkbox"
            className="mt-1 size-5 shrink-0 accent-primary"
            checked={prefs.fixed_bills_reminders}
            onChange={(e) => patch({ fixed_bills_reminders: e.target.checked })}
          />
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-[var(--border-hairline)] pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-md text-xs text-muted-foreground">
          {!VAPID_KEY
            ? "As notificações push de servidor ainda não têm a chave VAPID configurada neste ambiente. Pode testar alertas locais no ecrã."
            : "No iPhone, confirme também em Definições → Notificações → Melfy se as faixas estão ativas e o modo Foco desligado."}
        </p>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          {!needsIOSInstall && pushSupported && (
            <Button
              variant="outline"
              className="min-h-11 w-full rounded-full sm:w-auto"
              disabled={busy}
              onClick={() => void testLocalNotification()}
            >
              <Bell className="mr-2 size-4" /> Testar alerta no ecrã
            </Button>
          )}
          <Button
            variant="outline"
            className="min-h-11 w-full rounded-full sm:w-auto"
            disabled={!deviceSubscribed || busy}
            onClick={() => void sendTest()}
          >
            <Send className="mr-2 size-4" /> Testar push (servidor)
          </Button>
        </div>
      </div>
    </section>
  );
}
