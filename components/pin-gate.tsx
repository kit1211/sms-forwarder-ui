"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import { LockKeyIcon, ShieldKeyIcon } from "@hugeicons/core-free-icons";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

type Mode = "unlock" | "setup";

export function PinGate({ mode }: { mode: Mode }) {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [stage, setStage] = useState<"enter" | "confirm">("enter");
  const [pending, startTransition] = useTransition();

  const reset = () => {
    setPin("");
    setConfirmPin("");
    setStage("enter");
  };

  const submitUnlock = (value: string) => {
    startTransition(async () => {
      const res = await fetch("/api/settings/unlock", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pin: value }),
      });
      if (!res.ok) {
        toast.error("PIN ไม่ถูกต้อง");
        setPin("");
        return;
      }
      toast.success("ปลดล็อคแล้ว");
      router.refresh();
    });
  };

  const submitSetup = (value: string) => {
    startTransition(async () => {
      const res = await fetch("/api/settings/pin", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ newPin: value }),
      });
      if (!res.ok) {
        toast.error("ตั้ง PIN ไม่สำเร็จ");
        return;
      }
      toast.success("ตั้ง PIN เรียบร้อย");
      router.refresh();
    });
  };

  const onComplete = (value: string) => {
    if (mode === "unlock") {
      submitUnlock(value);
      return;
    }
    // setup mode: confirm step
    if (stage === "enter") {
      setPin(value);
      setStage("confirm");
      return;
    }
    if (value !== pin) {
      toast.error("PIN ไม่ตรงกัน ลองใหม่อีกครั้ง");
      reset();
      return;
    }
    setConfirmPin(value);
    submitSetup(value);
  };

  const isUnlock = mode === "unlock";
  const showValue = isUnlock ? pin : stage === "enter" ? pin : confirmPin;
  const onChange = (v: string) => {
    if (isUnlock) {
      setPin(v);
      return;
    }
    if (stage === "enter") setPin(v);
    else setConfirmPin(v);
  };

  return (
    <div className="mx-auto w-full max-w-md px-4 py-12 sm:px-6">
      <Card>
        <CardHeader className="items-center text-center">
          <div className="mb-2 inline-flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
            <HugeiconsIcon
              icon={isUnlock ? LockKeyIcon : ShieldKeyIcon}
              className="h-5 w-5"
            />
          </div>
          <CardTitle>
            {isUnlock ? "ป้อน PIN เพื่อเข้าหน้า Settings" : "ตั้งค่า PIN ครั้งแรก"}
          </CardTitle>
          <CardDescription>
            {isUnlock
              ? "กรอก PIN 6 หลักที่คุณตั้งไว้"
              : stage === "enter"
                ? "ตั้ง PIN 6 หลักเพื่อป้องกันหน้า Settings"
                : "ป้อน PIN เดิมอีกครั้งเพื่อยืนยัน"}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-4">
          <InputOTP
            key={`${mode}-${stage}`}
            maxLength={6}
            value={showValue}
            onChange={onChange}
            onComplete={onComplete}
            disabled={pending}
            autoFocus
            inputMode="numeric"
            pattern="[0-9]*"
          >
            <InputOTPGroup>
              <InputOTPSlot index={0} className="size-12 text-lg" />
              <InputOTPSlot index={1} className="size-12 text-lg" />
              <InputOTPSlot index={2} className="size-12 text-lg" />
            </InputOTPGroup>
            <InputOTPSeparator />
            <InputOTPGroup>
              <InputOTPSlot index={3} className="size-12 text-lg" />
              <InputOTPSlot index={4} className="size-12 text-lg" />
              <InputOTPSlot index={5} className="size-12 text-lg" />
            </InputOTPGroup>
          </InputOTP>

          {!isUnlock && stage === "confirm" ? (
            <Button variant="ghost" size="sm" onClick={reset}>
              เริ่มใหม่
            </Button>
          ) : null}

          <p className="text-xs text-muted-foreground">
            {isUnlock
              ? "ระบบจะปลดล็อคอัตโนมัติเมื่อกรอกครบ 6 หลัก"
              : "หากลืม PIN สามารถลบไฟล์ฐานข้อมูลและเริ่มใหม่ได้ (ข้อความจะหายไปด้วย)"}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
