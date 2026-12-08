export function generateSlugBase(brandName: string): string {
  const normalized = brandName
    .toLowerCase()
    .trim()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized || 'indian-atelier';
}

/**
 * Validates and normalizes a 10-digit Indian mobile number (starting with 6-9).
 * Accepts raw 10 digits or +91 / 0 prefixes with spaces or hyphens.
 */
export function normalizeIndianPhone(raw: string): {
  valid: boolean;
  digits: string;
  formatted: string;
  error?: string;
} {
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('91') && digits.length === 12) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0') && digits.length === 11) {
    digits = digits.slice(1);
  }

  if (!/^[6-9]\d{9}$/.test(digits)) {
    return {
      valid: false,
      digits,
      formatted: '',
      error: 'Enter a valid 10-digit Indian mobile number (starting with 6–9).',
    };
  }

  return {
    valid: true,
    digits,
    formatted: `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`,
  };
}

/**
 * Accepts @handle, handle, or full instagram.com URL and returns a safe https URL + display handle.
 */
export function normalizeInstagramInput(raw: string): {
  valid: boolean;
  url: string;
  handle: string;
  error?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: true, url: '', handle: '' };
  }

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (
        parsed.protocol !== 'https:' &&
        parsed.protocol !== 'http:'
      ) {
        return {
          valid: false,
          url: '',
          handle: '',
          error: 'Instagram link must use https://.',
        };
      }
      const cleanPath = parsed.pathname.replace(/\//g, '').trim();
      if (!cleanPath || !/^[a-zA-Z0-9._]{1,30}$/.test(cleanPath)) {
        return {
          valid: false,
          url: '',
          handle: '',
          error: 'Enter a valid Instagram profile URL or @handle.',
        };
      }
      return {
        valid: true,
        url: `https://instagram.com/${cleanPath}`,
        handle: `@${cleanPath}`,
      };
    } catch {
      return {
        valid: false,
        url: '',
        handle: '',
        error: 'Enter a valid Instagram profile URL or @handle.',
      };
    }
  }

  const handle = trimmed.replace(/^@/, '').replace(/\//g, '').trim();
  if (!/^[a-zA-Z0-9._]{1,30}$/.test(handle)) {
    return {
      valid: false,
      url: '',
      handle: '',
      error: 'Instagram handle may only contain letters, numbers, dots, and underscores.',
    };
  }

  return {
    valid: true,
    url: `https://instagram.com/${handle}`,
    handle: `@${handle}`,
  };
}

/**
 * Validates a 6-digit Indian postal pincode (first digit 1-9).
 */
export function validateIndianPincode(raw: string): {
  valid: boolean;
  pincode: string;
  error?: string;
} {
  const digits = raw.replace(/\D/g, '');
  if (!/^[1-9]\d{5}$/.test(digits)) {
    return {
      valid: false,
      pincode: digits,
      error: 'Enter a valid 6-digit Indian pincode.',
    };
  }
  return { valid: true, pincode: digits };
}

/**
 * Builds a safe https://wa.me/ URL with pre-filled encoded message text.
 */
export function buildWhatsAppUrl(
  phoneRaw: string | null | undefined,
  message: string
): string | null {
  if (!phoneRaw) return null;
  const digitsOnly = phoneRaw.replace(/\D/g, '');
  if (!digitsOnly) return null;

  let e164 = '';
  if (/^[6-9]\d{9}$/.test(digitsOnly)) {
    e164 = `91${digitsOnly}`;
  } else if (/^91[6-9]\d{9}$/.test(digitsOnly)) {
    e164 = digitsOnly;
  } else if (/^0[6-9]\d{9}$/.test(digitsOnly)) {
    e164 = `91${digitsOnly.slice(1)}`;
  } else if (digitsOnly.length >= 10 && digitsOnly.length <= 15) {
    e164 = digitsOnly.startsWith('91') ? digitsOnly : `91${digitsOnly}`;
  } else {
    return null;
  }

  return `https://wa.me/${e164}?text=${encodeURIComponent(message)}`;
}

