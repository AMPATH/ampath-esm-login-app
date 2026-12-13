import { openmrsFetch } from '@openmrs/esm-framework';
import { getOtp, otpErrorMessage, verifyOtp } from './otp.resource';

jest.mock('../utils/get-base-url', () => ({
  getEtlBaseUrl: jest.fn().mockResolvedValue('https://etl.example/etl'),
  getOtpKey: jest.fn().mockResolvedValue('legacy-key'),
  getSubDomain: jest.fn(),
}));

const mockOpenmrsFetch = jest.mocked(openmrsFetch);

function fetchError(status: number, responseBody: unknown) {
  return Object.assign(new Error(`Server responded with ${status}`), {
    response: { status },
    responseBody,
  });
}

describe('getOtp', () => {
  it('sends Basic credentials for the user requesting the OTP', async () => {
    mockOpenmrsFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: 'OTP sent' }),
    } as any);

    await expect(getOtp('yoshi', 'secret', 'y@example.com', '0700000000')).resolves.toBe('OTP sent');

    const [url, init] = mockOpenmrsFetch.mock.calls[0];
    expect(url).toMatch(/^https:\/\/etl\.example\/etl\/otp\?/);
    expect(init.headers).toEqual({ Authorization: `Basic ${window.btoa('yoshi:secret')}` });
  });

  it('surfaces the rate limit message and wait time from the server', async () => {
    mockOpenmrsFetch.mockRejectedValue(
      fetchError(429, { success: false, message: 'Please wait before requesting another OTP.', retryAfter: 42 }),
    );

    await expect(getOtp('yoshi', 'secret', '', '')).rejects.toThrow(
      'Please wait before requesting another OTP. Try again in 42 seconds.',
    );
  });
});

describe('verifyOtp', () => {
  it('surfaces the server message instead of the generic fetch error', async () => {
    mockOpenmrsFetch.mockRejectedValue(fetchError(403, { success: false, message: 'Forbidden' }));

    await expect(verifyOtp('yoshi', 'secret', '12345')).rejects.toThrow('Forbidden');
  });
});

describe('otpErrorMessage', () => {
  it('falls back to the error message when there is no response body', () => {
    expect(otpErrorMessage(new Error('Network down'))).toBe('Network down');
  });

  it('does not append a wait time for non-429 errors', () => {
    expect(otpErrorMessage(fetchError(500, { message: 'OTP could not be sent', retryAfter: 10 }))).toBe(
      'OTP could not be sent',
    );
  });
});
