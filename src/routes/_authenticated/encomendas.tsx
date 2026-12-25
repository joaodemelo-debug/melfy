import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  Check,
  List,
  Package,
  Plus,
  ShieldCheck,
  Warehouse,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { OrdersCalendar } from "@/components/orders-calendar";
import { OrderDetailSheet } from "@/components/order-detail-sheet";
import { OrderCreateDialog } from "@/components/order-create-dialog";
import { CompanyDetailSheet } from "@/components/company-detail-sheet";
import { cn } from "@/lib/utils";
import { dateLabel, money, todayISO } from "@/lib/format";
import { useCurrentUser } from "@/lib/data";
import {
  ORDER_STAGES,
  ROLE_META,
  canViewOrder,
  formatStockVisibility,
  getStageMeta,
  isOrderDelayed,
  stageBadgeClasses,
  type CommercialRole,
  type OrderStatus,
} from "@/lib/orders";
import {
  useCommercialCompanies,
  useCommercialOrders,
  useCommercialRole,
  useCommercialTeam,
  useCommercialVisits,
  useSaveCompany,
  useSetCommercialRole,
  useUpdateProductStock,
  useVisibleProducts,
  type CommercialCompany,
  type CommercialOrder,
  type VisibleProduct,
} from "@/lib/orders-data";

export const Route = createFileRoute("/_authenticated/encomendas")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Encomendas e Operações — Melfy" },
      {
        name: "description",
        content: "Calendário de encomendas, timeline operacional, empresas clientes e permissões.",
      },
      { property: "og:title", content: "Encomendas — Melfy" },
    ],
  }),
  component: OrdersWorkspacePage,
});

type MainTab = "calendario" | "lista" | "empresas" | "stock" | "equipa";

function OrdersWorkspacePage() {
  const { data: user } = useCurrentUser();
  const { data: role = "admin" } = useCommercialRole();
  const { data: team = [] } = useCommercialTeam();
  const { data: companies = [] } = useCommercialCompanies();
  const { data: orders = [] } = useCommercialOrders();
  const { data: visits = [] } = useCommercialVisits();
  const { data: products = [] } = useVisibleProducts();

  const [tab, setTab] = useState<MainTab>("calendario");
  const [companyFilter, setCompanyFilter] = useState("all");
  const [sellerFilter, setSellerFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);
  const [createOrderOpen, setCreateOrderOpen] = useState(false);
  const [createOrderPreset, setCreateOrderPreset] = useState<{
    companyId: string | null;
    visitId: string | null;
  }>({ companyId: null, visitId: null });
  const [companyDialogOpen, setCompanyDialogOpen] = useState(false);

  const userId = user?.id ?? "";
  const today = todayISO();

  // Respeita permissões do utilizador no filtro inicial
  const visibleCompanies = useMemo(() => {
    if (role === "admin" || role === "armazenista") return companies;
    return companies.filter((c) => c.assigned_seller_id === userId || !c.assigned_seller_id);
  }, [companies, role, userId]);

  const visibleOrders = useMemo(
    () => orders.filter((order) => canViewOrder(role, userId, order)),
    [orders, role, userId],
  );

  const filteredOrders = useMemo(
    () =>
      visibleOrders.filter((order) => {
        if (companyFilter !== "all" && order.company_id !== companyFilter) return false;
        if (sellerFilter !== "all" && order.seller_id !== sellerFilter) return false;
        if (statusFilter !== "all" && order.status !== statusFilter) return false;
        return true;
      }),
    [visibleOrders, companyFilter, sellerFilter, statusFilter],
  );

  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c])), [companies]);
  const sellerMap = useMemo(() => new Map(team.map((t) => [t.id, t])), [team]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId],
  );
  const selectedCompany = useMemo(
    () => companies.find((c) => c.id === selectedCompanyId) ?? null,
    [companies, selectedCompanyId],
  );

  const stats = useMemo(
    () => ({
      total: visibleOrders.length,
      pending: visibleOrders.filter((o) => o.status !== "concluido").length,
      delayed: visibleOrders.filter((o) => isOrderDelayed(o, today)).length,
      warehouse: visibleOrders.filter((o) =>
        ["faturado", "recebido", "em_preparacao", "pronto_entrega"].includes(o.status),
      ).length,
    }),
    [visibleOrders, today],
  );

  const canCreateOrder = role === "admin" || role === "vendedor";

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        title="Encomendas e Operações"
        subtitle={`Perfil ativo: ${ROLE_META[role].label} · Fluxo de 01 a 09 com timeline`}
        action={
          <div className="flex flex-wrap gap-2">
            {(role === "admin" || role === "vendedor") && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setCompanyDialogOpen(true)}
                className="gap-1.5"
              >
                <Building2 className="size-4" /> Empresa
              </Button>
            )}
            {canCreateOrder && (
              <Button
                size="sm"
                onClick={() => {
                  setCreateOrderPreset({ companyId: null, visitId: null });
                  setCreateOrderOpen(true);
                }}
                className="gap-1.5"
              >
                <Plus className="size-4" /> Nova encomenda
              </Button>
            )}
          </div>
        }
      />

      {/* Resumo operacional */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryCard label="Encomendas visíveis" value={String(stats.total)} />
        <SummaryCard label="Em curso" value={String(stats.pending)} tone="primary" />
        <SummaryCard label="Em atraso" value={String(stats.delayed)} tone="bad" />
        <SummaryCard label="No armazém" value={String(stats.warehouse)} />
      </div>

      {/* Navegação por abas */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {(
          [
            ["calendario", "Calendário", CalendarDays],
            ["lista", "Lista", List],
            ["empresas", "Empresas", Building2],
            ["stock", "Stock", Package],
            ...(role === "admin"
              ? ([["equipa", "Equipa e Permissões", ShieldCheck]] as const)
              : []),
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cn(
              "inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-4 text-xs font-semibold transition-colors",
              tab === key
                ? "border-primary bg-primary text-primary-foreground"
                : "border-[var(--border-hairline)] bg-[var(--surface-glass)] text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Filtros compartilhados para Calendário & Lista */}
      {(tab === "calendario" || tab === "lista") && (
        <div className="melfy-glass-card grid gap-3 !p-3.5 sm:grid-cols-3">
          <div className="space-y-1">
            <Label className="text-[11px] text-muted-foreground">Empresa</Label>
            <Select value={companyFilter} onValueChange={setCompanyFilter}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="Todas as empresas" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as empresas</SelectItem>
                {visibleCompanies.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] text-muted-foreground">Vendedor</Label>
            <Select value={sellerFilter} onValueChange={setSellerFilter}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="Todos os vendedores" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os vendedores</SelectItem>
                {team
                  .filter((t) => t.role === "vendedor" || t.role === "admin")
                  .map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.display_name || t.email || "Utilizador"}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] text-muted-foreground">Estado</Label>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="Todos os estados" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os estados</SelectItem>
                {ORDER_STAGES.map((stage) => (
                  <SelectItem key={stage.status} value={stage.status}>
                    {stage.step} — {stage.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {/* Aba Calendário */}
      {tab === "calendario" && (
        <section className="melfy-glass-card">
          <OrdersCalendar
            orders={filteredOrders}
            companies={companies}
            team={team}
            onSelectOrder={(order) => setSelectedOrderId(order.id)}
          />
        </section>
      )}

      {/* Aba Lista */}
      {tab === "lista" && (
        <section className="space-y-2.5">
          {filteredOrders.length === 0 ? (
            <div className="melfy-glass-card flex min-h-40 flex-col items-center justify-center text-center">
              <Warehouse className="mb-2 size-6 text-muted-foreground" />
              <p className="text-sm font-semibold">Nenhuma encomenda encontrada</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Ajuste os filtros ou registe uma nova encomenda.
              </p>
            </div>
          ) : (
            filteredOrders.map((order: CommercialOrder) => {
              const stage = getStageMeta(order.status);
              const delayed = isOrderDelayed(order, today);
              const progressPct = Math.round(((stage.index + 1) / ORDER_STAGES.length) * 100);
              return (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => setSelectedOrderId(order.id)}
                  className="melfy-glass-card w-full cursor-pointer space-y-2.5 text-left transition-transform hover:-translate-y-0.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-primary">
                          {order.order_number}
                        </span>
                        <span
                          className={cn(
                            "rounded-full border px-2.5 py-0.5 text-[10px] font-semibold",
                            stageBadgeClasses(order.status),
                          )}
                        >
                          {stage.step} · {stage.label}
                        </span>
                        {delayed && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-300">
                            <AlertTriangle className="size-3" /> Atrasada
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate text-sm font-bold">
                        {companyMap.get(order.company_id)?.name ?? "Empresa"}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Entrega: {dateLabel(order.expected_delivery_date)} · Vendedor:{" "}
                        {sellerMap.get(order.seller_id)?.display_name ?? "—"}
                        {order.primavera_ref ? ` · ${order.primavera_ref}` : ""}
                      </p>
                    </div>
                    <p className="melfy-amount shrink-0 text-sm font-extrabold">
                      {money(order.total_amount)}
                    </p>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-background/60">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </button>
              );
            })
          )}
        </section>
      )}

      {/* Aba Empresas */}
      {tab === "empresas" && (
        <section className="grid gap-3 md:grid-cols-2">
          {visibleCompanies.length === 0 ? (
            <div className="melfy-glass-card col-span-full py-10 text-center text-sm text-muted-foreground">
              Ainda não existem empresas registadas.
            </div>
          ) : (
            visibleCompanies.map((company: CommercialCompany) => {
              const compOrders = orders.filter((o) => o.company_id === company.id);
              const compVisits = visits.filter((v) => v.company_id === company.id);
              const pending = compOrders.filter((o) => o.status !== "concluido").length;
              const seller = sellerMap.get(company.assigned_seller_id ?? "");
              return (
                <button
                  key={company.id}
                  type="button"
                  onClick={() => setSelectedCompanyId(company.id)}
                  className="melfy-glass-card flex cursor-pointer flex-col justify-between gap-3 text-left transition-transform hover:-translate-y-0.5"
                >
                  <div>
                    <p className="text-base font-extrabold">{company.name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {company.location || "Localização não definida"} · Vendedor:{" "}
                      {seller?.display_name ?? seller?.email ?? "—"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 border-t border-[var(--border-hairline)] pt-2.5 text-xs">
                    <span className="rounded-full bg-accent px-2.5 py-0.5 font-semibold text-accent-foreground">
                      {compOrders.length} enc. ({pending} pend.)
                    </span>
                    <span className="rounded-full bg-background/60 px-2.5 py-0.5 font-semibold text-muted-foreground">
                      {compVisits.length} visitas
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </section>
      )}

      {/* Aba Stock (visibilidade por perfil) */}
      {tab === "stock" && <StockTab products={products} role={role} />}

      {/* Aba Equipa & Permissões (Admin) */}
      {tab === "equipa" && role === "admin" && <TeamPermissionsTab />}

      <OrderDetailSheet
        order={selectedOrder}
        onClose={() => setSelectedOrderId(null)}
        role={role}
        userId={userId}
        company={selectedOrder ? companyMap.get(selectedOrder.company_id) : undefined}
        seller={selectedOrder ? sellerMap.get(selectedOrder.seller_id) : undefined}
      />

      <CompanyDetailSheet
        company={selectedCompany}
        onClose={() => setSelectedCompanyId(null)}
        orders={visibleOrders}
        visits={visits}
        team={team}
        role={role}
        onSelectOrder={(order) => setSelectedOrderId(order.id)}
        onCreateOrderFromVisit={(companyId, visitId) => {
          setSelectedCompanyId(null);
          setCreateOrderPreset({ companyId, visitId });
          setCreateOrderOpen(true);
        }}
      />

      <OrderCreateDialog
        open={createOrderOpen}
        onClose={() => setCreateOrderOpen(false)}
        companies={visibleCompanies}
        products={products}
        role={role}
        presetCompanyId={createOrderPreset.companyId}
        presetVisitId={createOrderPreset.visitId}
      />

      <CompanyCreateDialog
        open={companyDialogOpen}
        onClose={() => setCompanyDialogOpen(false)}
        role={role}
      />
    </div>
  );
}

function SummaryCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "primary" | "bad";
}) {
  return (
    <div className="melfy-glass-card !p-4">
      <p className="text-[11px] font-semibold text-muted-foreground">{label}</p>
      <p
        className={cn(
          "melfy-amount mt-1 text-2xl font-extrabold",
          tone === "primary" && "text-primary",
          tone === "bad" && Number(value) > 0 && "text-rose-400",
        )}
      >
        {value}
      </p>
    </div>
  );
}

function StockTab({ products, role }: { products: VisibleProduct[]; role: CommercialRole }) {
  const updateStock = useUpdateProductStock();
  const [editing, setEditing] = useState<Record<string, { qty: string; threshold: string }>>({});

  async function save(product: VisibleProduct) {
    const draft = editing[product.id];
    const qty = Number(draft?.qty ?? product.visible_quantity ?? 0);
    const threshold = Number(draft?.threshold ?? product.low_stock_threshold ?? 10);
    try {
      await updateStock.mutateAsync({
        id: product.id,
        stock_quantity: qty,
        low_stock_threshold: threshold,
      });
      toast.success(`Stock de "${product.name}" atualizado.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao atualizar stock.");
    }
  }

  return (
    <section className="space-y-3">
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-glass)] p-3.5 text-xs text-muted-foreground">
        {role === "admin"
          ? "Administrador: visualiza quantidades reais e pode ajustar limites de stock baixo."
          : role === "armazenista"
            ? "Armazenista: visualiza quantidades operacionais para preparação."
            : "Vendedor: vê apenas Disponível em níveis normais, e a quantidade restante apenas quando atingir stock reduzido."}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {products.map((product) => {
          const vis = formatStockVisibility({
            role,
            availability: product.availability,
            visibleQuantity: product.visible_quantity,
            unit: product.unit,
          });
          const draft = editing[product.id];
          return (
            <div key={product.id} className="melfy-glass-card space-y-3 !p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] text-muted-foreground">{product.sku}</p>
                  <p className="truncate text-sm font-bold">{product.name}</p>
                  <p className="melfy-amount mt-0.5 text-xs text-muted-foreground">
                    {money(product.unit_price)} / {product.unit}
                  </p>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                    vis.tone === "ok" && "border-emerald-500/35 bg-emerald-500/15 text-emerald-300",
                    vis.tone === "low" && "border-amber-500/35 bg-amber-500/15 text-amber-300",
                    vis.tone === "out" && "border-rose-500/35 bg-rose-500/15 text-rose-300",
                  )}
                >
                  {vis.label}
                </span>
              </div>
              {role === "admin" && (
                <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2 border-t border-[var(--border-hairline)] pt-2.5">
                  <div className="space-y-1">
                    <Label className="text-[10px]">Stock real</Label>
                    <Input
                      type="number"
                      min={0}
                      className="h-8 text-xs tnum"
                      value={draft?.qty ?? String(product.visible_quantity ?? 0)}
                      onChange={(e) =>
                        setEditing((prev) => ({
                          ...prev,
                          [product.id]: {
                            qty: e.target.value,
                            threshold:
                              prev[product.id]?.threshold ??
                              String(product.low_stock_threshold ?? 10),
                          },
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[10px]">Limite baixo</Label>
                    <Input
                      type="number"
                      min={0}
                      className="h-8 text-xs tnum"
                      value={draft?.threshold ?? String(product.low_stock_threshold ?? 10)}
                      onChange={(e) =>
                        setEditing((prev) => ({
                          ...prev,
                          [product.id]: {
                            qty: prev[product.id]?.qty ?? String(product.visible_quantity ?? 0),
                            threshold: e.target.value,
                          },
                        }))
                      }
                    />
                  </div>
                  <Button size="sm" variant="outline" className="h-8" onClick={() => save(product)}>
                    <Check className="size-3.5" />
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function TeamPermissionsTab() {
  const { data: team = [] } = useCommercialTeam();
  const setRole = useSetCommercialRole();

  async function handleRoleChange(userId: string, role: CommercialRole) {
    try {
      await setRole.mutateAsync({ user_id: userId, role });
      toast.success(`Perfil atualizado para ${ROLE_META[role].label}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível alterar o perfil.");
    }
  }

  return (
    <section className="space-y-4">
      <div className="grid gap-3 md:grid-cols-3">
        {(["admin", "vendedor", "armazenista"] as const).map((r) => (
          <div key={r} className="melfy-glass-card space-y-2 !p-4">
            <p className="text-sm font-extrabold">{ROLE_META[r].label}</p>
            <p className="text-xs text-muted-foreground">{ROLE_META[r].summary}</p>
            <ul className="space-y-1 pt-1 text-[11px] text-foreground/90">
              {ROLE_META[r].permissions.map((perm) => (
                <li key={perm} className="flex items-start gap-1.5">
                  <Check className="mt-0.5 size-3 shrink-0 text-primary" />
                  <span>{perm}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="melfy-glass-card divide-y divide-[var(--border-hairline)] !p-0">
        {team.map((member) => (
          <div key={member.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">
                {member.display_name || member.email || "Utilizador"}
              </p>
              <p className="truncate text-xs text-muted-foreground">{member.email ?? "—"}</p>
            </div>
            <Select
              value={member.role}
              onValueChange={(value) => handleRoleChange(member.id, value as CommercialRole)}
            >
              <SelectTrigger className="w-44 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="admin">Administrador</SelectItem>
                <SelectItem value="vendedor">Vendedor</SelectItem>
                <SelectItem value="armazenista">Armazenista</SelectItem>
              </SelectContent>
            </Select>
          </div>
        ))}
      </div>
    </section>
  );
}

function CompanyCreateDialog({
  open,
  onClose,
  role,
}: {
  open: boolean;
  onClose: () => void;
  role: CommercialRole;
}) {
  const save = useSaveCompany();
  const { data: team = [] } = useCommercialTeam();
  const [name, setName] = useState("");
  const [nuit, setNuit] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [location, setLocation] = useState("");
  const [sellerId, setSellerId] = useState("");
  const [notes, setNotes] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Indique o nome da empresa.");
      return;
    }
    try {
      await save.mutateAsync({
        name,
        nuit,
        contact_name: contactName,
        contact_phone: contactPhone,
        location,
        assigned_seller_id: sellerId || null,
        notes,
      });
      toast.success("Empresa adicionada.");
      setName("");
      setNuit("");
      setContactName("");
      setContactPhone("");
      setLocation("");
      setNotes("");
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível guardar a empresa.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nova empresa cliente</DialogTitle>
          <DialogDescription>
            Registe a empresa para acompanhar visitas, encomendas e conversão.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="comp-name">Nome da empresa</Label>
            <Input id="comp-name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="comp-nuit">NUIT (opcional)</Label>
              <Input id="comp-nuit" value={nuit} onChange={(e) => setNuit(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="comp-phone">Telefone</Label>
              <Input
                id="comp-phone"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="comp-contact">Contacto</Label>
              <Input
                id="comp-contact"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="comp-location">Localização</Label>
              <Input
                id="comp-location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
          </div>
          {role === "admin" && team.length > 0 && (
            <div className="space-y-1">
              <Label>Vendedor responsável</Label>
              <Select value={sellerId} onValueChange={setSellerId}>
                <SelectTrigger>
                  <SelectValue placeholder="Eu próprio" />
                </SelectTrigger>
                <SelectContent>
                  {team.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.display_name || m.email} ({ROLE_META[m.role].label})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="space-y-1">
            <Label htmlFor="comp-notes">Observações comerciais</Label>
            <Textarea
              id="comp-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "A guardar…" : "Guardar empresa"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
