"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Search01Icon,
  RefreshIcon,
  Delete02Icon,
  Copy01Icon,
  FilterIcon,
  CheckmarkCircle02Icon,
  InboxIcon,
} from "@hugeicons/core-free-icons";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type Message = {
  id: number;
  phone: string;
  text: string;
  sim: string | null;
  device: string | null;
  extra1: string | null;
  extra2: string | null;
  otp: string | null;
  received_at: number;
  created_at: number;
};

type ListResponse = {
  items: Message[];
  total: number;
  limit: number;
  offset: number;
};

const PAGE_SIZE = 50;

export function InboxView({
  initialAutoRefresh,
}: {
  initialAutoRefresh: number;
}) {
  const [items, setItems] = useState<Message[] | null>(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [phone, setPhone] = useState("");
  const [hasOtpOnly, setHasOtpOnly] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(initialAutoRefresh);
  const [offset, setOffset] = useState(0);

  const debouncedQRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [debouncedQ, setDebouncedQ] = useState("");

  useEffect(() => {
    if (debouncedQRef.current) clearTimeout(debouncedQRef.current);
    debouncedQRef.current = setTimeout(() => setDebouncedQ(q), 250);
    return () => {
      if (debouncedQRef.current) clearTimeout(debouncedQRef.current);
    };
  }, [q]);

  const fetchMessages = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      const params = new URLSearchParams();
      if (debouncedQ) params.set("q", debouncedQ);
      if (phone) params.set("phone", phone);
      if (hasOtpOnly) params.set("hasOtp", "1");
      params.set("limit", String(PAGE_SIZE));
      params.set("offset", String(offset));

      try {
        const res = await fetch(`/api/messages?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: ListResponse = await res.json();
        setItems(data.items);
        setTotal(data.total);
      } catch (err) {
        console.error(err);
        if (!silent) toast.error("โหลดข้อความล้มเหลว");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [debouncedQ, phone, hasOtpOnly, offset],
  );

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  useEffect(() => {
    setOffset(0);
  }, [debouncedQ, phone, hasOtpOnly]);

  useEffect(() => {
    if (!autoRefresh || autoRefresh <= 0) return;
    const id = setInterval(() => fetchMessages(true), autoRefresh * 1000);
    return () => clearInterval(id);
  }, [autoRefresh, fetchMessages]);

  const onDelete = async (id: number) => {
    try {
      const res = await fetch(`/api/messages/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      toast.success("ลบข้อความแล้ว");
      setItems((prev) => prev?.filter((m) => m.id !== id) ?? prev);
      setTotal((t) => Math.max(0, t - 1));
    } catch {
      toast.error("ลบไม่สำเร็จ");
    }
  };

  const copyOtp = async (otp: string) => {
    try {
      await navigator.clipboard.writeText(otp);
      toast.success(`คัดลอกรหัส ${otp} แล้ว`, {
        icon: "✓",
        duration: 1800,
      });
    } catch {
      toast.error("คัดลอกไม่สำเร็จ");
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.floor(offset / PAGE_SIZE) + 1;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">กล่องข้อความ SMS</h1>
        <p className="text-sm text-muted-foreground">
          ข้อความที่ส่งต่อจากแอป Forward SMS to REST API ทั้งหมด {total.toLocaleString()} รายการ
        </p>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end sm:gap-4">
          <div className="flex-1">
            <Label htmlFor="q" className="text-xs text-muted-foreground">
              ค้นหา (ข้อความ / เบอร์)
            </Label>
            <div className="relative mt-1">
              <HugeiconsIcon
                icon={Search01Icon}
                className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                id="q"
                placeholder="ค้นข้อความ, เบอร์ผู้ส่ง..."
                className="pl-9"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
          </div>
          <div className="w-full sm:w-44">
            <Label htmlFor="phone" className="text-xs text-muted-foreground">
              เบอร์ผู้ส่ง
            </Label>
            <Input
              id="phone"
              placeholder="เช่น 0812345678"
              className="mt-1"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <div className="w-full sm:w-40">
            <Label className="text-xs text-muted-foreground">ประเภท</Label>
            <Select
              value={hasOtpOnly ? "otp" : "all"}
              onValueChange={(v) => setHasOtpOnly(v === "otp")}
            >
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">ทั้งหมด</SelectItem>
                <SelectItem value="otp">มี OTP</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="w-full sm:w-40">
            <Label className="text-xs text-muted-foreground">รีเฟรชอัตโนมัติ</Label>
            <Select
              value={String(autoRefresh)}
              onValueChange={(v) => setAutoRefresh(Number(v))}
            >
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="0">ปิด</SelectItem>
                <SelectItem value="5">ทุก 5 วินาที</SelectItem>
                <SelectItem value="10">ทุก 10 วินาที</SelectItem>
                <SelectItem value="30">ทุก 30 วินาที</SelectItem>
                <SelectItem value="60">ทุก 1 นาที</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => fetchMessages()}
            disabled={loading}
            className="sm:self-end"
          >
            <HugeiconsIcon icon={RefreshIcon} className={cn("h-4 w-4", loading && "animate-spin")} />
            <span>รีเฟรช</span>
          </Button>
        </CardContent>
      </Card>

      {(debouncedQ || phone || hasOtpOnly) ? (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <HugeiconsIcon icon={FilterIcon} className="h-3.5 w-3.5" />
          <span>กำลังกรอง:</span>
          {debouncedQ ? <Badge variant="secondary">ค้นหา: {debouncedQ}</Badge> : null}
          {phone ? <Badge variant="secondary">เบอร์: {phone}</Badge> : null}
          {hasOtpOnly ? <Badge variant="secondary">เฉพาะมี OTP</Badge> : null}
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs"
            onClick={() => {
              setQ("");
              setPhone("");
              setHasOtpOnly(false);
            }}
          >
            ล้างตัวกรอง
          </Button>
        </div>
      ) : null}

      <div className="space-y-2">
        {loading && items === null ? (
          <SkeletonList />
        ) : items && items.length > 0 ? (
          items.map((m) => (
            <MessageRow
              key={m.id}
              message={m}
              onDelete={() => onDelete(m.id)}
              onCopyOtp={copyOtp}
              highlight={debouncedQ}
            />
          ))
        ) : (
          <EmptyState filtering={!!(debouncedQ || phone || hasOtpOnly)} />
        )}
      </div>

      {total > PAGE_SIZE ? (
        <Pagination
          page={currentPage}
          totalPages={totalPages}
          onPrev={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
          onNext={() => setOffset(offset + PAGE_SIZE)}
        />
      ) : null}
    </div>
  );
}

function MessageRow({
  message,
  onDelete,
  onCopyOtp,
  highlight,
}: {
  message: Message;
  onDelete: () => void;
  onCopyOtp: (otp: string) => void;
  highlight?: string;
}) {
  const time = useMemo(() => formatRelative(message.received_at), [message.received_at]);
  const fullTime = useMemo(
    () => new Date(message.received_at).toLocaleString(),
    [message.received_at],
  );

  return (
    <Card className="group transition-colors hover:border-foreground/20">
      <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium tabular-nums">{message.phone}</span>
            {message.sim ? (
              <Badge variant="outline" className="text-[10px]">
                SIM {message.sim}
              </Badge>
            ) : null}
            {message.device ? (
              <Badge variant="outline" className="text-[10px]">
                {message.device}
              </Badge>
            ) : null}
            <span className="text-muted-foreground" title={fullTime}>
              · {time}
            </span>
          </div>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
            <Highlight text={message.text} term={highlight} />
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {message.otp ? (
            <button
              type="button"
              onClick={() => onCopyOtp(message.otp!)}
              className="group/otp inline-flex items-center gap-2 rounded-md border border-dashed border-primary/40 bg-primary/5 px-3 py-1.5 font-mono text-base font-semibold tracking-widest text-foreground transition-colors hover:bg-primary/10"
              title="คัดลอกรหัส OTP"
            >
              <span>{message.otp}</span>
              <HugeiconsIcon
                icon={Copy01Icon}
                className="h-3.5 w-3.5 text-muted-foreground transition-colors group-hover/otp:text-foreground"
              />
            </button>
          ) : null}
          <Button
            variant="ghost"
            size="icon"
            onClick={onDelete}
            className="text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
            aria-label="ลบข้อความ"
            title="ลบข้อความ"
          >
            <HugeiconsIcon icon={Delete02Icon} className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function Highlight({ text, term }: { text: string; term?: string }) {
  if (!term || !term.trim()) return <>{text}</>;
  const safe = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${safe})`, "gi"));
  return (
    <>
      {parts.map((p, i) =>
        p.toLowerCase() === term.toLowerCase() ? (
          <mark
            key={i}
            className="rounded bg-yellow-200/70 px-0.5 text-foreground dark:bg-yellow-500/30"
          >
            {p}
          </mark>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

function Pagination({
  page,
  totalPages,
  onPrev,
  onNext,
}: {
  page: number;
  totalPages: number;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-muted-foreground">
        หน้า {page} / {totalPages}
      </span>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onPrev} disabled={page <= 1}>
          ก่อนหน้า
        </Button>
        <Button variant="outline" size="sm" onClick={onNext} disabled={page >= totalPages}>
          ถัดไป
        </Button>
      </div>
    </div>
  );
}

function SkeletonList() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 5 }).map((_, i) => (
        <Card key={i}>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-12" />
            </div>
            <Skeleton className="mt-2 h-4 w-full" />
            <Skeleton className="mt-1.5 h-4 w-3/4" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function EmptyState({ filtering }: { filtering: boolean }) {
  return (
    <Card className="border-dashed">
      <CardContent className="flex flex-col items-center gap-2 py-16 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <HugeiconsIcon icon={filtering ? FilterIcon : InboxIcon} className="h-5 w-5" />
        </div>
        <p className="font-medium">
          {filtering ? "ไม่พบข้อความตามที่กรอง" : "ยังไม่มีข้อความ"}
        </p>
        <p className="max-w-md text-sm text-muted-foreground">
          {filtering
            ? "ลองเปลี่ยนคำค้นหาหรือล้างตัวกรองดูครับ"
            : "ติดตั้งแอป Forward SMS to REST API บนมือถือ แล้วตั้งค่า URL ปลายทางเป็น endpoint ในหน้า Settings"}
        </p>
        {!filtering ? (
          <a
            href="/settings"
            className="mt-2 inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
          >
            <HugeiconsIcon icon={CheckmarkCircle02Icon} className="h-4 w-4" />
            ไปยังหน้า Settings
          </a>
        ) : null}
      </CardContent>
    </Card>
  );
}

function formatRelative(ts: number): string {
  const diff = Date.now() - ts;
  const sec = Math.round(diff / 1000);
  if (sec < 60) return "เมื่อสักครู่";
  const min = Math.round(sec / 60);
  if (min < 60) return `${min} นาทีที่แล้ว`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr} ชั่วโมงที่แล้ว`;
  const day = Math.round(hr / 24);
  if (day < 30) return `${day} วันที่แล้ว`;
  return new Date(ts).toLocaleDateString();
}
