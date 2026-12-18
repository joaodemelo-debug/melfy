import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Copy,
  ExternalLink,
  Link2,
  Link2Off,
  RefreshCw,
  Smartphone,
  Wifi,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

type Device = {
  id: string;
  device_name: string;
  platform: string;
  created_at: string;
  last_seen_at: string | null;
  revoked_at: string | null;
};

type Sync = {
  id: string;
  received_count: number;
  processed_count: number;
  ignored_count: number;
  failed_count: number;
  started_at: string;
  completed_at: string | null;
};

type Message = {
  id: string;
  reference: string | null;
  status: string;
  error_message: string | null;
  parsed_payload: Record<string, unknown> | null;
  received_at: string;
  occurred_at: string | null;
};

const endpoint = `${(import.meta.env["VITE_SUPABASE_URL"] as string | undefined) ?? ""}/functions/v1/melfy-connect`;

function dateTime(value: string | null) {
  if (!value) return "Ainda não sincronizado";
  return new Intl.DateTimeFormat("pt-MZ", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value),
  );
}

function operationLabel(value: unknown) {
  const labels: Record<string, string> = {
    purchase: "Compra / despesa",
    received: "Recebimento / receita",
    sent: "Transferência enviada",
    withdrawal: "Levantamento",
    deposit: "Depósito",
  };
  return typeof value === "string" ? (labels[value] ?? value) : "Não reconhecida";
}

export function MelfyConnectIOS() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [syncs, setSyncs] = useState<Sync[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [deviceName, setDeviceName] = useState("O meu iPhone");
  const [newToken, setNewToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [manualToken, setManualToken] = useState("");
  const [manualSms, setManualSms] = useState("");

  const activeDevices = useMemo(() => devices.filter((d) => !d.revoked_at), [devices]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [deviceResult, syncResult, messageResult] = await Promise.all([
        supabase
          .from("melfy_connect_devices")
          .select("id, device_name, platform, created_at, last_seen_at, revoked_at")
          .eq("platform", "ios")
          .order("created_at", { ascending: false }),
        supabase
          .from("melfy_connect_syncs")
          .select(
            "id, received_count, processed_count, ignored_count, failed_count, started_at, completed_at",
          )
          .order("started_at", { ascending: false })
          .limit(8),
        supabase
          .from("melfy_connect_messages")
          .select("id, reference, status, error_message, parsed_payload, received_at, occurred_at")
          .order("received_at", { ascending: false })
          .limit(12),
      ]);
      if (deviceResult.error) throw deviceResult.error;
      if (syncResult.error) throw syncResult.error;
      if (messageResult.error) throw messageResult.error;
      setDevices((deviceResult.data ?? []) as Device[]);
      setSyncs((syncResult.data ?? []) as Sync[]);
      setMessages((messageResult.data ?? []) as Message[]);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Não foi possível carregar o Melfy Connect.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function registerDevice() {
    const name = deviceName.trim();
    if (!name) {
      toast.error("Indique um nome para o iPhone.");
      return;
    }
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("melfy-connect", {
        body: { action: "register", device_name: name, platform: "ios" },
      });
      if (error) throw error;
      if (!data?.device_token || !data?.device?.id)
        throw new Error(data?.error ?? "A API não devolveu as credenciais do dispositivo.");
      setNewToken(data.device_token as string);
      toast.success("iPhone associado. Copie o token agora; ele só é apresentado uma vez.");
      await load();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível associar o iPhone. Confirme se a função foi publicada no Supabase.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function revokeDevice(id: string) {
    if (!window.confirm("Desassociar este iPhone? A automação deixará de conseguir sincronizar."))
      return;
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("melfy-connect", {
        body: { action: "revoke", device_id: id },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      toast.success("Dispositivo desassociado.");
      if (newToken) setNewToken(null);
      await load();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Não foi possível desassociar o dispositivo.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function sendManualMessage() {
    const token = (manualToken || newToken || "").trim();
    const sms = manualSms.trim();
    if (!token) {
      toast.error("Cole o token do dispositivo associado.");
      return;
    }
    if (!sms) {
      toast.error("Cole o conteúdo de um SMS M-Pesa.");
      return;
    }
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("melfy-connect", {
        headers: { Authorization: `Bearer ${token}` },
        body: { messages: [{ sender: "M-Pesa", body: sms }] },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      toast.success(
        `Sincronização recebida: ${data?.processed ?? 0} processada(s), ${data?.pending ?? 0} pendente(s).`,
      );
      setManualSms("");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível enviar a mensagem.");
    } finally {
      setBusy(false);
    }
  }

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copiado.`);
    } catch {
      toast.error("Não foi possível copiar automaticamente. Selecione e copie o texto.");
    }
  }

  const latest = syncs[0];
  const pendingCount = messages.filter((m) => m.status === "pending").length;
  const failedCount = messages.filter((m) => m.status === "failed").length;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-xl bg-emerald-500/15 text-emerald-500">
              <Smartphone className="size-5" />
            </span>
            <div>
              <h2 className="font-semibold">Melfy Connect para iPhone</h2>
              <p className="text-sm text-muted-foreground">
                Receção de SMS M-Pesa através da automação pessoal Atalhos.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-600">
            <AlertCircle className="size-3.5" /> Requer configuração
          </span>
        </div>
        <p className="mt-4 text-sm leading-6 text-muted-foreground">
          O iOS não permite que o Melfy leia toda a caixa de SMS. Uma automação pessoal do Atalhos
          encaminha apenas as mensagens que corresponderem ao filtro definido por si.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-muted/60 p-3">
            <p className="text-xs text-muted-foreground">iPhones associados</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{activeDevices.length}</p>
          </div>
          <div className="rounded-xl bg-muted/60 p-3">
            <p className="text-xs text-muted-foreground">Última sincronização</p>
            <p className="mt-1 text-sm font-semibold">{dateTime(latest?.completed_at ?? null)}</p>
          </div>
          <div className="rounded-xl bg-muted/60 p-3">
            <p className="text-xs text-muted-foreground">Mensagens por rever</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{pendingCount}</p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border bg-card p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <Link2 className="size-5 text-primary" />
          <h2 className="font-semibold">Associar iPhone</h2>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Crie uma credencial individual para este iPhone.
        </p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-2">
            <Label htmlFor="connect-device-name">Nome do dispositivo</Label>
            <Input
              id="connect-device-name"
              value={deviceName}
              maxLength={80}
              onChange={(e) => setDeviceName(e.target.value)}
              placeholder="O meu iPhone"
            />
          </div>
          <Button onClick={() => void registerDevice()} disabled={busy}>
            <Link2 className="mr-2 size-4" />
            {busy ? "A associar…" : "Associar iPhone"}
          </Button>
        </div>
        {newToken && (
          <div className="mt-4 space-y-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-600">
              <CheckCircle2 className="size-4" /> Dispositivo associado com sucesso
            </div>
            <p className="text-xs leading-5 text-muted-foreground">
              Copie este token e guarde-o no Atalho do iPhone. Por segurança, não será possível
              voltar a consultá-lo nesta página. Se o perder, desassocie o dispositivo e crie outro.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input readOnly value={newToken} className="font-mono text-xs" />
              <Button variant="outline" onClick={() => void copy(newToken, "Token do dispositivo")}>
                <Copy className="mr-2 size-4" /> Copiar token
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="rounded-2xl border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold">Dispositivos</h2>
            <p className="text-sm text-muted-foreground">Acesso individual e revogável.</p>
          </div>
          <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`mr-2 size-4 ${loading ? "animate-spin" : ""}`} /> Atualizar
          </Button>
        </div>
        <div className="mt-4 space-y-2">
          {devices.length === 0 ? (
            <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">
              Ainda não há iPhones associados.
            </p>
          ) : (
            devices.map((device) => (
              <div
                key={device.id}
                className="flex flex-wrap items-center gap-3 rounded-xl border p-3"
              >
                <span className="grid size-10 place-items-center rounded-lg bg-muted">
                  <Smartphone className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{device.device_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {device.revoked_at
                      ? "Desassociado"
                      : `Último contacto: ${dateTime(device.last_seen_at)}`}
                  </p>
                </div>
                {device.revoked_at ? (
                  <span className="text-xs text-muted-foreground">Revogado</span>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => void revokeDevice(device.id)}
                  >
                    <Link2Off className="mr-1.5 size-4" /> Desassociar
                  </Button>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      <div className="rounded-2xl border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold">Configurar Atalhos no iPhone</h2>
            <p className="text-sm text-muted-foreground">Configure uma única vez em cada iPhone.</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => setShowGuide((v) => !v)}>
            {showGuide ? "Ocultar passos" : "Ver configuração"}
          </Button>
        </div>
        {showGuide && (
          <div className="mt-4 space-y-4 text-sm">
            <div className="rounded-xl bg-muted/50 p-3">
              <p className="font-semibold">1. Criar uma automação de Mensagens</p>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
                <li>Abra a aplicação Atalhos no iPhone.</li>
                <li>Entre em Automação e crie uma automação pessoal para Mensagem.</li>
                <li>
                  Filtre pelo remetente M-Pesa (ou pelo texto identificador que aparece no SMS).
                </li>
                <li>
                  Escolha executar imediatamente / desative a confirmação, se essa opção estiver
                  disponível.
                </li>
                <li>Use a entrada da automação como texto SMS recebido.</li>
              </ol>
            </div>
            <div className="rounded-xl bg-muted/50 p-3">
              <p className="font-semibold">2. Enviar para o Melfy</p>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
                <li>Adicione a ação URL e indique o endpoint abaixo.</li>
                <li>Adicione Obter conteúdo do URL, método POST.</li>
                <li>
                  Em Cabeçalhos, adicione Authorization com o valor Bearer seguido do token do
                  iPhone.
                </li>
                <li>
                  Defina o corpo como JSON: messages é uma lista com um objeto contendo sender igual
                  a M-Pesa e body igual à variável Entrada do Atalho.
                </li>
                <li>Guarde a automação e envie um SMS de teste real para validar o fluxo.</li>
              </ol>
            </div>
            <div className="space-y-2">
              <Label>Endpoint de sincronização</Label>
              <div className="flex gap-2">
                <Input readOnly value={endpoint} className="font-mono text-xs" />
                <Button
                  size="icon"
                  variant="outline"
                  aria-label="Copiar endpoint"
                  onClick={() => void copy(endpoint, "Endpoint")}
                >
                  <Copy className="size-4" />
                </Button>
              </div>
            </div>
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs leading-5 text-muted-foreground">
              <strong className="text-foreground">Importante:</strong> a automação não importa SMS
              antigos e pode depender de confirmação, desbloqueio ou das condições do iOS. O Atalho
              só deve encaminhar SMS do remetente financeiro correto. Não existe acesso geral à
              caixa de entrada nem garantia de fila offline persistente neste fluxo.
            </div>
            <a
              className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
              href="https://support.apple.com/guide/shortcuts/communication-triggers-apdd711f9dff/ios"
              target="_blank"
              rel="noreferrer"
            >
              Guia oficial da Apple <ExternalLink className="size-3.5" />
            </a>
          </div>
        )}
      </div>

      <div className="rounded-2xl border bg-card p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <Wifi className="size-5 text-primary" />
          <h2 className="font-semibold">Teste manual / alternativa</h2>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Use para testar a ligação ou enviar um SMS copiado quando a automação não estiver
          disponível. Isto não lê a caixa de SMS automaticamente.
        </p>
        <div className="mt-4 space-y-3">
          <div className="space-y-2">
            <Label htmlFor="connect-manual-token">Token do dispositivo</Label>
            <Input
              id="connect-manual-token"
              type="password"
              autoComplete="off"
              value={manualToken}
              onChange={(e) => setManualToken(e.target.value)}
              placeholder="Cole o token apresentado ao associar o iPhone"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="connect-manual-sms">Conteúdo original do SMS</Label>
            <Textarea
              id="connect-manual-sms"
              value={manualSms}
              onChange={(e) => setManualSms(e.target.value)}
              rows={4}
              maxLength={5000}
              placeholder="Cole aqui o texto completo do SMS M-Pesa…"
            />
          </div>
          <Button onClick={() => void sendManualMessage()} disabled={busy || !manualSms.trim()}>
            {busy ? "A enviar…" : "Enviar mensagem para o Melfy"}
          </Button>
        </div>
      </div>

      <div className="rounded-2xl border bg-card p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold">Histórico de sincronização</h2>
            <p className="text-sm text-muted-foreground">
              Últimas execuções recebidas pelo servidor.
            </p>
          </div>
          <Activity className="size-5 text-muted-foreground" />
        </div>
        <div className="mt-4 space-y-2">
          {syncs.length === 0 ? (
            <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">
              Nenhuma sincronização recebida.
            </p>
          ) : (
            syncs.map((sync) => (
              <div key={sync.id} className="rounded-xl border p-3">
                <div className="flex flex-wrap justify-between gap-2">
                  <p className="text-sm font-semibold">{dateTime(sync.started_at)}</p>
                  <span className="text-xs text-muted-foreground">
                    {sync.completed_at ? "Concluída" : "Em curso"}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
                  <span>Recebidas: {sync.received_count}</span>
                  <span>Processadas: {sync.processed_count}</span>
                  <span>Ignoradas: {sync.ignored_count}</span>
                  <span>Falhas: {sync.failed_count}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="rounded-2xl border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold">Mensagens recentes</h2>
            <p className="text-sm text-muted-foreground">
              O conteúdo original permanece cifrado no servidor.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Wifi className="size-4" /> {pendingCount} pendentes · {failedCount} falhas
          </div>
        </div>
        <div className="mt-4 space-y-2">
          {messages.length === 0 ? (
            <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">
              As mensagens recebidas aparecerão aqui.
            </p>
          ) : (
            messages.map((message) => (
              <div key={message.id} className="rounded-xl border p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">
                      {operationLabel(message.parsed_payload?.["operation"])}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {message.reference ? `Ref. ${message.reference}` : "Sem referência"} ·{" "}
                      {dateTime(message.occurred_at)}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${message.status === "processed" ? "bg-emerald-500/10 text-emerald-600" : message.status === "failed" ? "bg-red-500/10 text-red-600" : "bg-amber-500/10 text-amber-600"}`}
                  >
                    {message.status === "processed"
                      ? "Processada"
                      : message.status === "failed"
                        ? "Falhou"
                        : message.status === "duplicate"
                          ? "Duplicada"
                          : "Pendente"}
                  </span>
                </div>
                {message.error_message && (
                  <p className="mt-2 text-xs text-amber-600">{message.error_message}</p>
                )}
                {typeof message.parsed_payload?.["amount"] === "number" && (
                  <p className="mt-2 text-sm font-semibold tabular-nums">
                    {(message.parsed_payload["amount"] as number).toLocaleString("pt-MZ", {
                      minimumFractionDigits: 2,
                    })}{" "}
                    MZN
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
