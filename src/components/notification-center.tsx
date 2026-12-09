import { useEffect, useMemo, useState } from "react";
import { Bell, BellRing, CheckCheck, CircleAlert, Info, ShieldAlert } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Alert } from "@/lib/alerts";

export function NotificationCenter({ alerts, userId }: { alerts: Alert[]; userId: string }) {
  const storageKey = `melfy-read-notifications-${userId}`;
  const [readIds, setReadIds] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try { setReadIds(JSON.parse(localStorage.getItem(storageKey) || "[]")); }
    catch { setReadIds([]); }
  }, [storageKey]);
  const unread = useMemo(() => alerts.filter((alert) => !readIds.includes(alert.id)), [alerts, readIds]);
  function markAllRead() {
    const next = alerts.map((alert) => alert.id);
    setReadIds(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* read state remains for this session */ }
  }
  function markRead(id: string) {
    const next = [...new Set([...readIds, id])];
    setReadIds(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* read state remains for this session */ }
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Notificações: ${unread.length} por ler`} className="relative size-10 rounded-full">
          {unread.length ? <BellRing className="size-5" /> : <Bell className="size-5" />}
          {unread.length > 0 && <span className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-5 text-white">{unread.length > 9 ? "9+" : unread.length}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(92vw,380px)] p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div><h3 className="font-semibold">Notificações</h3><p className="text-xs text-muted-foreground">{unread.length ? `${unread.length} por ler` : "Está tudo em dia"}</p></div>
          {unread.length > 0 && <Button variant="ghost" size="sm" className="h-8 gap-1.5 text-xs" onClick={markAllRead}><CheckCheck className="size-3.5" /> Marcar lidas</Button>}
        </div>
        <div className="max-h-[min(60vh,420px)] overflow-y-auto p-2">
          {alerts.length === 0 ? <div className="px-4 py-10 text-center"><Bell className="mx-auto mb-2 size-6 text-muted-foreground" /><p className="text-sm font-medium">Sem notificações</p><p className="mt-1 text-xs text-muted-foreground">Avisos importantes sobre o seu orçamento e despesas aparecerão aqui.</p></div> :
            [...alerts].reverse().map((alert) => {
              const isRead = readIds.includes(alert.id);
              const Icon = alert.level === "danger" ? ShieldAlert : alert.level === "warning" ? CircleAlert : Info;
              return <button key={alert.id} type="button" onClick={() => markRead(alert.id)} className={`flex w-full items-start gap-3 rounded-xl px-3 py-3 text-left transition-colors hover:bg-muted ${isRead ? "opacity-55" : "bg-accent/35"}`}>
                <span className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-full ${alert.level === "danger" ? "bg-red-100 text-red-600" : alert.level === "warning" ? "bg-amber-100 text-amber-700" : "bg-blue-100 text-blue-600"}`}><Icon className="size-4" /></span>
                <span className="min-w-0 flex-1"><span className="block text-sm leading-5">{alert.text}</span><span className="mt-1 block text-[10px] text-muted-foreground">{isRead ? "Lida" : "Toque para marcar como lida"}</span></span>
                {!isRead && <span className="mt-2 size-2 shrink-0 rounded-full bg-primary" />}
              </button>;
            })}
        </div>
        <div className="border-t p-3"><Link to="/configuracoes" onClick={() => setOpen(false)} className="block text-center text-xs font-semibold text-primary">Gerir notificações e lembretes</Link></div>
      </PopoverContent>
    </Popover>
  );
}
