import apiClient from '../api/client';

function bufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBuffer(base64url: string): ArrayBuffer {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function isWebAuthnSupported(): boolean {
  return typeof window !== 'undefined' && !!window.PublicKeyCredential;
}

export async function registerBiometric(userId: string, label: string): Promise<void> {
  if (!isWebAuthnSupported()) {
    throw new Error('Biometric login is not supported on this browser/device.');
  }

  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: { name: 'Grocery Bill Generator' },
      user: {
        id: new TextEncoder().encode(userId),
        name: label,
        displayName: label,
      },
      pubKeyCredParams: [{ alg: -7, type: 'public-key' }, { alg: -257, type: 'public-key' }],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
      },
      timeout: 60000,
    },
  })) as PublicKeyCredential | null;

  if (!credential) {
    throw new Error('Biometric registration was cancelled.');
  }

  const credentialId = bufferToBase64Url(credential.rawId);
  await apiClient.post('/auth/webauthn/register', { credentialId });
}

export async function loginWithBiometric(shopCode: string, contact: string) {
  if (!isWebAuthnSupported()) {
    throw new Error('Biometric login is not supported on this browser/device.');
  }

  const { data: options } = await apiClient.post('/auth/webauthn/login-options', {
    shopCode,
    contact,
  });

  const assertion = (await navigator.credentials.get({
    publicKey: {
      challenge: base64UrlToBuffer(options.challenge),
      allowCredentials: [
        {
          id: base64UrlToBuffer(options.credentialId),
          type: 'public-key',
        },
      ],
      userVerification: 'required',
      timeout: 60000,
    },
  })) as PublicKeyCredential | null;

  if (!assertion) {
    throw new Error('Biometric verification was cancelled.');
  }

  const credentialId = bufferToBase64Url(assertion.rawId);
  const { data } = await apiClient.post('/auth/webauthn/login', {
    shopCode,
    contact,
    credentialId,
  });
  return data;
}
