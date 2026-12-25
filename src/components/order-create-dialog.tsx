import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { money, todayISO } from "@/lib/format";
import { formatStockVisibility, type CommercialRole } from "@/lib/orders";
import {
  useCreateOrder,
  type CommercialCompany,
  type OrderItem,
  type VisibleProduct,
} from "@/lib/orders-data";

export function OrderCreateDialog({
  open,
  onClose,
  companies,
  products,
  role,
  presetCompanyId,
  presetVisitId,
}: {
  open: boolean;
  onClose: () => void;
  companies: CommercialCompany[];
  products: VisibleProduct[];
  role: CommercialRole;
  presetCompanyId?: string | null;
  presetVisitId?: string | null;
}) {
  const createOrder = useCreateOrder();
  const [companyId, setCompanyId] = useState(presetCompanyId || companies[0]?.id || "");
  const [expectedDate, setExpectedDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().slice(0, 10);
  });
  const [selectedProductId, setSelectedProductId] = useState(products[0]?.id || "");
  const [qty, setQty] = useState("1");
  const [items, setItems] = useState<OrderItem[]>([]);
  const [notes, setNotes] = useState("");
  const [submitImmediately, setSubmitImmediately] = useState(true);

  const effectiveCompanyId = companyId || presetCompanyId || companies[0]?.id || "";
  const effectiveProductId = selectedProductId || products[0]?.id || "";

  const total = useMemo(
    () => items.reduce((sum, item) => sum + item.qty * item.unit_price, 0),
    [items],
  );

  function addItem() {
    const product = products.find((p) => p.id === effectiveProductId);
    const parsedQty = Math.max(1, Math.floor(Number(qty) || 0));
    if (!product) {
      toast.error("Selecione um produto.");
      return;
    }
    if (product.availability === "indisponivel") {
      toast.error("Este produto está indisponível em stock.");
      return;
    }
    setItems((prev) => {
      const existing = prev.find((item) => item.product_id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product_id === product.id ? { ...item, qty: item.qty + parsedQty } : item,
        );
      }
      return [
        ...prev,
        {
          product_id: product.id,
          name: product.name,
          qty: parsedQty,
          unit_price: product.unit_price,
        },
      ];
    });
    setQty("1");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!effectiveCompanyId) {
      toast.error("Selecione a empresa cliente.");
      return;
    }
    if (items.length === 0) {
      toast.error("Adicione pelo menos um produto à encomenda.");
      return;
    }
    try {
      await createOrder.mutateAsync({
        company_id: effectiveCompanyId,
        expected_delivery_date: expectedDate || todayISO(),
        from_visit_id: presetVisitId || null,
        notes,
        items,
        submitToPrimavera: submitImmediately,
      });
      toast.success(
        submitImmediately
          ? "Encomenda criada e enviada para registo no Primavera."
          : "Encomenda criada como Iniciado.",
      );
      setItems([]);
      setNotes("");
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível criar a encomenda.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Nova encomenda</DialogTitle>
          <DialogDescription>
            Registe os produtos, a data prevista de entrega e acompanhe o fluxo até à conclusão.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ord-company">Empresa cliente</Label>
              <Select value={effectiveCompanyId} onValueChange={setCompanyId}>
                <SelectTrigger id="ord-company">
                  <SelectValue placeholder="Selecione a empresa" />
                </SelectTrigger>
                <SelectContent>
                  {companies.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ord-date">Entrega prevista</Label>
              <Input
                id="ord-date"
                type="date"
                value={expectedDate}
                onChange={(e) => setExpectedDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-glass)] p-3">
            <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Adicionar produtos
            </Label>
            <div className="grid grid-cols-[minmax(0,1fr)_5rem_auto] items-end gap-2">
              <Select value={effectiveProductId} onValueChange={setSelectedProductId}>
                <SelectTrigger aria-label="Produto">
                  <SelectValue placeholder="Produto" />
                </SelectTrigger>
                <SelectContent>
                  {products.map((p) => {
                    const stock = formatStockVisibility({
                      role,
                      availability: p.availability,
                      visibleQuantity: p.visible_quantity,
                      unit: p.unit,
                    });
                    return (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name} · {stock.label}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
              <Input
                type="number"
                min={1}
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                aria-label="Quantidade"
                className="tnum"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={addItem}
                aria-label="Adicionar produto"
              >
                <Plus className="size-4" />
              </Button>
            </div>

            {items.length > 0 && (
              <div className="divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)] pt-2">
                {items.map((item) => (
                  <div
                    key={item.product_id}
                    className="flex items-center justify-between gap-2 py-1.5 text-xs"
                  >
                    <span className="min-w-0 truncate">
                      <strong>{item.qty}×</strong> {item.name}
                    </span>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="melfy-amount font-semibold">
                        {money(item.qty * item.unit_price)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setItems((prev) => prev.filter((x) => x.product_id !== item.product_id))
                        }
                        className="cursor-pointer text-muted-foreground hover:text-destructive"
                        aria-label={`Remover ${item.name}`}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
                <div className="flex justify-between pt-2 text-sm font-extrabold">
                  <span>Total estimado</span>
                  <span className="melfy-amount text-primary">{money(total)}</span>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ord-notes">Observações comerciais</Label>
            <Textarea
              id="ord-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Horário preferencial de entrega, instruções especiais…"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={submitImmediately}
              onChange={(e) => setSubmitImmediately(e.target.checked)}
              className="size-4 accent-primary"
            />
            Submeter já para registo no Primavera (Etapa 02)
          </label>

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={createOrder.isPending}>
              {createOrder.isPending ? "A guardar…" : "Guardar encomenda"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
