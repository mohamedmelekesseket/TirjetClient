// Analytics tracking utility for client-side

const SESSION_TIMEOUT = 30 * 60 * 1000; // 30 minutes in milliseconds
const VISITOR_ID_KEY = 'tirjet_visitor_id';
const SESSION_ID_KEY = 'tirjet_session_id';
const SESSION_START_KEY = 'tirjet_session_start';

// Generate a random UUID v4
function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// Get or create visitor ID (persists for 1 year)
export function getVisitorId(): string {
  let visitorId = localStorage.getItem(VISITOR_ID_KEY);
  if (!visitorId) {
    visitorId = generateUUID();
    localStorage.setItem(VISITOR_ID_KEY, visitorId);
  }
  return visitorId;
}

// Get or create session ID (expires after 30 minutes of inactivity)
export function getSessionId(): string {
  const now = Date.now();
  const sessionStart = parseInt(localStorage.getItem(SESSION_START_KEY) || '0', 10);
  
  // Check if session has expired
  if (now - sessionStart > SESSION_TIMEOUT) {
    // Create new session
    const newSessionId = generateUUID();
    localStorage.setItem(SESSION_ID_KEY, newSessionId);
    localStorage.setItem(SESSION_START_KEY, now.toString());
    return newSessionId;
  }
  
  // Update session activity time
  localStorage.setItem(SESSION_START_KEY, now.toString());
  
  let sessionId = localStorage.getItem(SESSION_ID_KEY);
  if (!sessionId) {
    sessionId = generateUUID();
    localStorage.setItem(SESSION_ID_KEY, sessionId);
    localStorage.setItem(SESSION_START_KEY, now.toString());
  }
  
  return sessionId;
}

// Detect device category
export function getDeviceCategory(): 'desktop' | 'mobile' | 'tablet' | 'unknown' {
  const ua = navigator.userAgent.toLowerCase();
  
  if (/mobile|android|iphone|ipod|blackberry|iemobile|opera mini/i.test(ua)) {
    return 'mobile';
  }
  if (/tablet|ipad|playbook|kindle/i.test(ua)) {
    return 'tablet';
  }
  if (/desktop|windows|macintosh|linux|x11/i.test(ua)) {
    return 'desktop';
  }
  return 'unknown';
}

// Track page view
export async function trackPageView(path: string): Promise<void> {
  const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
  
  // Exclude admin and dashboard pages
  if (path.startsWith('/dashboard') || path.startsWith('/admin')) {
    return;
  }
  
  try {
    await fetch(`${API}/api/analytics/track`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        visitorId: getVisitorId(),
        sessionId: getSessionId(),
        path,
        deviceCategory: getDeviceCategory(),
        referrer: document.referrer || '',
      }),
    });
  } catch (error) {
    // Silent fail - don't break the app if analytics fails
    console.error('Analytics tracking failed:', error);
  }
}
