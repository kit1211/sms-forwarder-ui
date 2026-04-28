"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Copy01Icon,
  RefreshIcon,
  ViewIcon,
  ViewOffSlashIcon,
  CheckmarkCircle02Icon,
  AlertCircleIcon,
  Delete02Icon,
  LockKeyIcon,
  Logout02Icon,
  ShieldKeyIcon,
} from "@hugeicons/core-free-icons";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from "@/components/ui/input-otp";

type Settings = {
  appName: string;
  ingestApiKey: string;
  requireApiKey: boolean;
  retentionDays: number;
  autoRefreshSeconds: number;
  hasSettingsPin: boolean;
};

export function SettingsView({
  initial,
  baseUrl,
}: {
  initial: Settings;
  baseUrl: string;
}) {
  const router = useRouter();
  const [appName, setAppName] = useState(initial.appName);
  const [retentionDays, setRetentionDays] = useState(String(initial.retentionDays));
  const [autoRefreshSeconds, setAutoRefreshSeconds] = useState(
    String(initial.autoRefreshSeconds),
  );
  const [requireApiKey, setRequireApiKey] = useState(initial.requireApiKey);
  const [apiKey, setApiKey] = useState(initial.ingestApiKey);
  const [showKey, setShowKey] = useState(false);
  const [pending, startTransition] = useTransition();

  const ingestUrlGet = `${baseUrl}/api/sms?${requireApiKey ? `key=${encodeURIComponent(apiKey)}&` : ""}phone=%phonenumber%&text=%text%&sim=%sim%&device=%deviceid%`;
  const ingestUrlPost = `${baseUrl}/api/sms`;

  const save = () => {
    startTransition(async () => {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          appName,
          retentionDays: Number(retentionDays),
          autoRefreshSeconds: Number(autoRefreshSeconds),
          requireApiKey,
        }),
      });
      if (!res.ok) {
        toast.error("บันทึกไม่สำเร็จ");
        return;
      }
      toast.success("บันทึกการตั้งค่าแล้ว");
    });
  };

  const toggleRequireApiKey = (value: boolean) => {
    setRequireApiKey(value);
    startTransition(async () => {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ requireApiKey: value }),
      });
      if (!res.ok) {
        setRequireApiKey(!value);
        toast.error("เปลี่ยนค่าไม่สำเร็จ");
        return;
      }
      toast.success(
        value
          ? "เปิดการตรวจ API key แล้ว — ต้องส่ง key ที่ถูกต้องเท่านั้น"
          : "ปิดการตรวจ API key แล้ว — endpoint รับทุกคน (ใช้ระวัง)",
      );
    });
  };

  const rotate = () => {
    startTransition(async () => {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ rotateApiKey: true }),
      });
      if (!res.ok) {
        toast.error("สร้าง API key ใหม่ไม่สำเร็จ");
        return;
      }
      const data: Settings = await res.json();
      setApiKey(data.ingestApiKey);
      toast.success("สร้าง API key ใหม่แล้ว — อย่าลืมอัปเดตในแอป!");
    });
  };

  const clearAll = () => {
    if (!confirm("ลบข้อความทั้งหมดออกจากฐานข้อมูล? การลบไม่สามารถกู้คืนได้")) return;
    startTransition(async () => {
      const res = await fetch("/api/messages", { method: "DELETE" });
      if (!res.ok) {
        toast.error("ลบไม่สำเร็จ");
        return;
      }
      const data: { removed: number } = await res.json();
      toast.success(`ลบ ${data.removed} ข้อความแล้ว`);
    });
  };

  const lock = () => {
    startTransition(async () => {
      await fetch("/api/settings/lock", { method: "POST" });
      toast.success("ล็อคหน้า Settings แล้ว");
      router.refresh();
    });
  };

  const copy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`คัดลอก${label}แล้ว`);
    } catch {
      toast.error("คัดลอกไม่สำเร็จ");
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">การตั้งค่า</h1>
          <p className="text-sm text-muted-foreground">
            ตั้งค่าการเชื่อมต่อกับแอป Forward SMS to REST API และพฤติกรรมของระบบ
          </p>
        </div>
        {initial.hasSettingsPin ? (
          <Button variant="outline" size="sm" onClick={lock} disabled={pending}>
            <HugeiconsIcon icon={Logout02Icon} className="h-4 w-4" />
            <span>ล็อคหน้านี้</span>
          </Button>
        ) : null}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">การเชื่อมต่อกับแอปส่ง SMS</CardTitle>
          <CardDescription>
            เปิดแอป &quot;Forward SMS to REST API&quot; บนมือถือ แล้ววาง URL ด้านล่างเป็น Server URL
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs defaultValue="get">
            <TabsList>
              <TabsTrigger value="get">GET</TabsTrigger>
              <TabsTrigger value="post">POST</TabsTrigger>
            </TabsList>
            <TabsContent value="get" className="space-y-3 pt-3">
              <div>
                <Label className="text-xs text-muted-foreground">URL (GET)</Label>
                <div className="mt-1 flex gap-2">
                  <Input
                    readOnly
                    value={ingestUrlGet}
                    className="font-mono text-xs"
                    onFocus={(e) => e.currentTarget.select()}
                  />
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => copy(ingestUrlGet, "URL")}
                  >
                    <HugeiconsIcon icon={Copy01Icon} className="h-4 w-4" />
                  </Button>
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  ใช้กับการตั้งค่า GET ในแอป (ใส่ placeholder %phonenumber%, %text%, %sim%, %deviceid% ตามฟอร์แมตของแอป)
                </p>
              </div>
            </TabsContent>
            <TabsContent value="post" className="space-y-3 pt-3">
              <div>
                <Label className="text-xs text-muted-foreground">URL (POST)</Label>
                <div className="mt-1 flex gap-2">
                  <Input
                    readOnly
                    value={ingestUrlPost}
                    className="font-mono text-xs"
                    onFocus={(e) => e.currentTarget.select()}
                  />
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => copy(ingestUrlPost, "URL")}
                  >
                    <HugeiconsIcon icon={Copy01Icon} className="h-4 w-4" />
                  </Button>
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  ในแอป POST: ส่ง form fields <code className="font-mono">phone</code>,{" "}
                  <code className="font-mono">text</code>, <code className="font-mono">sim</code>,{" "}
                  <code className="font-mono">device</code>
                  {requireApiKey ? (
                    <>
                      {" "}
                      และเพิ่ม HTTP header{" "}
                      <code className="font-mono">x-api-key: &lt;API key&gt;</code>
                    </>
                  ) : null}
                </p>
              </div>
            </TabsContent>
          </Tabs>

          <Separator />

          <div className="flex items-start justify-between gap-4 rounded-md border bg-muted/30 p-3">
            <div className="space-y-0.5">
              <Label htmlFor="require-key" className="text-sm font-medium">
                ต้องใช้ API key
              </Label>
              <p className="text-xs text-muted-foreground">
                {requireApiKey
                  ? "Endpoint ป้องกันด้วย API key — ปลอดภัย แต่ต้องตั้งค่าในแอปยุ่งยากขึ้น"
                  : "Endpoint เปิดสาธารณะ — ตั้งค่าในแอปง่าย แต่ใครก็ส่งข้อมูลเข้ามาได้"}
              </p>
            </div>
            <Switch
              id="require-key"
              checked={requireApiKey}
              onCheckedChange={toggleRequireApiKey}
              disabled={pending}
            />
          </div>

          <div className={requireApiKey ? "" : "opacity-50"}>
            <Label htmlFor="apikey" className="text-xs text-muted-foreground">
              API Key สำหรับ ingest endpoint
            </Label>
            <div className="mt-1 flex gap-2">
              <Input
                id="apikey"
                readOnly
                disabled={!requireApiKey}
                type={showKey ? "text" : "password"}
                value={apiKey}
                className="font-mono text-xs"
                onFocus={(e) => e.currentTarget.select()}
              />
              <Button
                variant="outline"
                size="icon"
                disabled={!requireApiKey}
                onClick={() => setShowKey(!showKey)}
                aria-label={showKey ? "ซ่อน" : "แสดง"}
              >
                <HugeiconsIcon
                  icon={showKey ? ViewOffSlashIcon : ViewIcon}
                  className="h-4 w-4"
                />
              </Button>
              <Button
                variant="outline"
                size="icon"
                disabled={!requireApiKey}
                onClick={() => copy(apiKey, "API key")}
              >
                <HugeiconsIcon icon={Copy01Icon} className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                disabled={!requireApiKey || pending}
                onClick={rotate}
              >
                <HugeiconsIcon icon={RefreshIcon} className="h-4 w-4" />
                <span>สร้างใหม่</span>
              </Button>
            </div>
            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
              <HugeiconsIcon
                icon={requireApiKey ? CheckmarkCircle02Icon : AlertCircleIcon}
                className={
                  requireApiKey
                    ? "h-3.5 w-3.5 text-emerald-500"
                    : "h-3.5 w-3.5 text-amber-500"
                }
              />
              {requireApiKey
                ? "ตรวจ API key อัตโนมัติทุก request"
                : "ปิดการตรวจ API key — ใครก็ส่งข้อมูลเข้ามาได้"}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">ทั่วไป</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="appName">ชื่อแอป</Label>
            <Input
              id="appName"
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
              className="mt-1"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="retention">เก็บข้อความไว้ (วัน)</Label>
              <Input
                id="retention"
                type="number"
                min={0}
                max={3650}
                value={retentionDays}
                onChange={(e) => setRetentionDays(e.target.value)}
                className="mt-1"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                ตั้งเป็น 0 เพื่อเก็บถาวร (ไม่ลบอัตโนมัติ)
              </p>
            </div>
            <div>
              <Label htmlFor="autorefresh">รีเฟรชอัตโนมัติ (วินาที)</Label>
              <Input
                id="autorefresh"
                type="number"
                min={0}
                max={3600}
                value={autoRefreshSeconds}
                onChange={(e) => setAutoRefreshSeconds(e.target.value)}
                className="mt-1"
              />
              <p className="mt-1 text-xs text-muted-foreground">ตั้งเป็น 0 เพื่อปิด</p>
            </div>
          </div>

          <div className="flex justify-end">
            <Button onClick={save} disabled={pending}>
              บันทึก
            </Button>
          </div>
        </CardContent>
      </Card>

      <PinSecuritySection hasPin={initial.hasSettingsPin} />

      <Card className="border-destructive/30">
        <CardHeader>
          <CardTitle className="text-base text-destructive">โซนอันตราย</CardTitle>
          <CardDescription>การกระทำในโซนนี้ไม่สามารถกู้คืนได้</CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant="destructive"
            onClick={clearAll}
            disabled={pending}
          >
            <HugeiconsIcon icon={Delete02Icon} className="h-4 w-4" />
            <span>ลบข้อความทั้งหมด</span>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function PinSecuritySection({ hasPin }: { hasPin: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [newPin, setNewPin] = useState("");
  const [pending, startTransition] = useTransition();

  const change = () => {
    if (newPin.length !== 6) {
      toast.error("PIN ต้องเป็นตัวเลข 6 หลัก");
      return;
    }
    startTransition(async () => {
      const res = await fetch("/api/settings/pin", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ newPin }),
      });
      if (!res.ok) {
        toast.error("เปลี่ยน PIN ไม่สำเร็จ");
        return;
      }
      toast.success("เปลี่ยน PIN เรียบร้อย");
      setOpen(false);
      setNewPin("");
    });
  };

  const remove = () => {
    if (!confirm("ลบ PIN? หน้า Settings จะกลายเป็นเข้าได้โดยไม่ต้องใส่ PIN")) return;
    startTransition(async () => {
      const res = await fetch("/api/settings/pin", { method: "DELETE" });
      if (!res.ok) {
        toast.error("ลบ PIN ไม่สำเร็จ");
        return;
      }
      toast.success("ลบ PIN แล้ว");
      router.refresh();
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">ความปลอดภัย</CardTitle>
        <CardDescription>
          PIN 6 หลักสำหรับเข้าหน้า Settings เท่านั้น (ไม่กระทบการรับ SMS)
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-start justify-between gap-4 rounded-md border bg-muted/30 p-3">
          <div className="flex items-start gap-3">
            <HugeiconsIcon
              icon={hasPin ? LockKeyIcon : ShieldKeyIcon}
              className={
                hasPin
                  ? "h-5 w-5 text-emerald-500"
                  : "h-5 w-5 text-muted-foreground"
              }
            />
            <div>
              <p className="text-sm font-medium">
                {hasPin ? "PIN กำลังใช้งาน" : "ยังไม่มี PIN"}
              </p>
              <p className="text-xs text-muted-foreground">
                {hasPin
                  ? "หน้านี้ต้องป้อน PIN เพื่อเข้าใช้งาน"
                  : "หน้านี้เข้าได้โดยไม่ต้องใส่ PIN"}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm">
                  {hasPin ? "เปลี่ยน PIN" : "ตั้ง PIN"}
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-sm">
                <DialogHeader>
                  <DialogTitle>
                    {hasPin ? "เปลี่ยน PIN" : "ตั้ง PIN"}
                  </DialogTitle>
                  <DialogDescription>
                    ตั้ง PIN 6 หลัก ใช้สำหรับเข้าหน้า Settings ครั้งถัดไป
                  </DialogDescription>
                </DialogHeader>
                <div className="flex justify-center py-4">
                  <InputOTP
                    maxLength={6}
                    value={newPin}
                    onChange={setNewPin}
                    onComplete={(v) => setNewPin(v)}
                    autoFocus
                    inputMode="numeric"
                    pattern="[0-9]*"
                  >
                    <InputOTPGroup>
                      <InputOTPSlot index={0} className="size-11 text-base" />
                      <InputOTPSlot index={1} className="size-11 text-base" />
                      <InputOTPSlot index={2} className="size-11 text-base" />
                    </InputOTPGroup>
                    <InputOTPSeparator />
                    <InputOTPGroup>
                      <InputOTPSlot index={3} className="size-11 text-base" />
                      <InputOTPSlot index={4} className="size-11 text-base" />
                      <InputOTPSlot index={5} className="size-11 text-base" />
                    </InputOTPGroup>
                  </InputOTP>
                </div>
                <DialogFooter>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setOpen(false);
                      setNewPin("");
                    }}
                  >
                    ยกเลิก
                  </Button>
                  <Button
                    onClick={change}
                    disabled={newPin.length !== 6 || pending}
                  >
                    บันทึก
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
            {hasPin ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={remove}
                disabled={pending}
                className="text-muted-foreground hover:text-destructive"
              >
                ลบ PIN
              </Button>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
