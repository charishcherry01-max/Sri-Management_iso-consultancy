import { NextResponse } from 'next/server';
import { sendContactQueryEmail } from '../../../lib/mailer';
import { checkRateLimit, getClientIp } from '../../../lib/rateLimit';

export async function POST(request: Request) {
  try {
    // 1. Rate Limiting Check (The Bouncer)
    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`contact_${clientIp}`, { limit: 5, windowMs: 10 * 60 * 1000 });
    
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { 
          success: false, 
          message: `Too many attempts. Please wait ${rateCheck.retryAfterSec || 60} seconds before trying again, or call us directly.` 
        },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { name, email, phone, message, hp_website } = body;

    // 2. Honeypot Bot Trap (Invisible trap for automated spam robots)
    if (hp_website && hp_website.trim().length > 0) {
      // Silently pretend success to deceive the bot without sending any emails
      return NextResponse.json({ success: true, message: 'Your message has been sent successfully.' });
    }

    // 3. Validation
    if (!name || !email || !message) {
      return NextResponse.json(
        { success: false, message: 'Please provide your name, email, and message.' },
        { status: 400 }
      );
    }

    // Basic email format check
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { success: false, message: 'Please provide a valid email address.' },
        { status: 400 }
      );
    }

    const emailSent = await sendContactQueryEmail({ name, email, phone, message });

    if (!emailSent) {
      console.error('Failed to send contact query email.');
      return NextResponse.json(
        { success: false, message: 'Failed to send your message. Please try again or reach out directly by phone.' },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, message: 'Your message has been sent successfully.' });
  } catch (error: any) {
    console.error('API /api/contact error:', error);
    return NextResponse.json({ success: false, message: error.message || 'Server error' }, { status: 500 });
  }
}
