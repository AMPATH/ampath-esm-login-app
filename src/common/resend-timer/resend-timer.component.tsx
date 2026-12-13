import React, { useEffect, useRef, useState } from 'react';
import { InlineLoading } from '@carbon/react';
import styles from './resend-timer.scss';
import { getEmailAndPhone, getOtp } from '../../resources/otp.resource';
import { useSession } from '@openmrs/esm-framework';

interface ResendTimerProps {
  username: string;
  password: string;
}

export const RESEND_SECONDS = 60;

const ResendTimer: React.FC<ResendTimerProps> = ({ username, password }) => {
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Guards against repeated clicks before the `isSending` state update has re-rendered the control.
  const isSendingRef = useRef(false);
  const session = useSession();

  const uuid = session?.user?.person?.uuid;

  useEffect(() => {
    if (secondsLeft === 0) return;

    const timer = setInterval(() => {
      setSecondsLeft((s) => Math.max(s - 1, 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const handleResend = async () => {
    if (isSendingRef.current || secondsLeft > 0) {
      return;
    }

    isSendingRef.current = true;
    setIsSending(true);
    setError(null);

    try {
      const { email, phone } = await getEmailAndPhone(uuid, username, password);
      await getOtp(username, password, email, phone);
      // Start the cooldown only once a code has actually been sent.
      setSecondsLeft(RESEND_SECONDS);
    } catch (err: any) {
      setError(err?.message || 'Failed to resend OTP. Please try again.');
    } finally {
      isSendingRef.current = false;
      setIsSending(false);
    }
  };

  return (
    <>
      <p>
        Didn&apos;t get a code?{' '}
        {secondsLeft > 0 ? (
          <>
            After <span className={styles.timeLeft}>{formatTime(secondsLeft)}</span> you can <span>Resend</span>
          </>
        ) : isSending ? (
          <InlineLoading className={styles.sending} description="Sending..." />
        ) : (
          <button type="button" className={styles.link} onClick={handleResend} disabled={isSending}>
            Resend
          </button>
        )}
      </p>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </>
  );
};

export default ResendTimer;
