import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import ResendTimer, { RESEND_SECONDS } from './resend-timer.component';
import { getOtp } from '../../resources/otp.resource';

jest.mock('../../resources/otp.resource', () => ({
  getOtp: jest.fn(),
}));

const mockGetOtp = jest.mocked(getOtp);

describe('ResendTimer', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const waitOutCooldown = () =>
    act(() => {
      for (let i = 0; i < RESEND_SECONDS; i++) {
        jest.advanceTimersByTime(1000);
      }
    });

  it('does not offer resend until the cooldown has elapsed', () => {
    render(<ResendTimer username="yoshi" password="secret" />);
    expect(screen.queryByRole('button', { name: /resend/i })).not.toBeInTheDocument();

    waitOutCooldown();

    expect(screen.getByRole('button', { name: /resend/i })).toBeInTheDocument();
  });

  it('sends only one OTP when resend is clicked repeatedly', async () => {
    let resolveOtp: (value: unknown) => void;
    mockGetOtp.mockImplementation(() => new Promise((resolve) => (resolveOtp = resolve)));

    render(<ResendTimer username="yoshi" password="secret" />);
    waitOutCooldown();

    const resend = screen.getByRole('button', { name: /resend/i });
    fireEvent.click(resend);
    fireEvent.click(resend);
    fireEvent.click(resend);

    await waitFor(() => expect(mockGetOtp).toHaveBeenCalledTimes(1));
    expect(mockGetOtp).toHaveBeenCalledWith('yoshi', 'secret');
    expect(screen.queryByRole('button', { name: /resend/i })).not.toBeInTheDocument();

    await act(async () => resolveOtp('sent'));

    // Cooldown restarts after a successful send
    expect(screen.getByText('1:00')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /resend/i })).not.toBeInTheDocument();
  });

  it('shows an error and allows retry when resend fails', async () => {
    mockGetOtp.mockRejectedValueOnce(new Error('SMS gateway unavailable'));

    render(<ResendTimer username="yoshi" password="secret" />);
    waitOutCooldown();

    fireEvent.click(screen.getByRole('button', { name: /resend/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('SMS gateway unavailable');
    expect(screen.getByRole('button', { name: /resend/i })).toBeEnabled();
  });
});
