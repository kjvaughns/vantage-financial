import { useId } from "react";
import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

export function ApplicationConsent({
  checked,
  onChange,
  className,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  className?: string;
}) {
  const id = useId();
  return (
    <div data-testid="communication-consent" className={cn("flex items-start gap-3", className)}>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 h-4 w-4 shrink-0 accent-vantage-gold"
      />
      <p className="text-[14px] leading-relaxed text-vantage-fog">
        <label htmlFor={id} className="cursor-pointer">
          I agree to receive calls, text messages, and emails from Vantage Financial regarding my application, interview confirmations, appointment reminders, rescheduling and licensing progress. Message frequency varies. Message and data rates may apply. Reply STOP to opt out or HELP for assistance. Consent is not required to apply.
        </label>{" "}
        View our <Link to="/privacy" className="text-vantage-ivory underline underline-offset-2">Privacy Policy</Link> and <Link to="/terms" className="text-vantage-ivory underline underline-offset-2">Terms of Service</Link>.
      </p>
    </div>
  );
}
