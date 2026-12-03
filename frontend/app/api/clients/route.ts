import { NextResponse } from 'next/server';
import { sendRegistrationEmail } from '../../../lib/mailer';
import { checkRateLimit, getClientIp } from '../../../lib/rateLimit';

export async function POST(request: Request) {
  try {
    // 1. Rate Limiting Check (The Bouncer)
    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`register_${clientIp}`, { limit: 5, windowMs: 10 * 60 * 1000 });
    
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { 
          success: false, 
          message: `Too many registration attempts. Please wait ${rateCheck.retryAfterSec || 60} seconds before trying again, or contact us directly.` 
        },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { userType, name, email, phone, company, standard, serviceType, message, hp_website } = body;
    
    // 2. Honeypot Bot Trap
    if (hp_website && hp_website.trim().length > 0) {
      // Silently pretend success to deceive the bot without sending any emails
      return NextResponse.json({ success: true, message: 'Client registered successfully.' }, { status: 201 });
    }

    // 3. Validation
    if (!name || !email || !phone || !standard) {
      return NextResponse.json({ success: false, message: 'Missing required fields.' }, { status: 400 });
    }

    // Email format check
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json({ success: false, message: 'Please provide a valid email address.' }, { status: 400 });
    }

    const data = { id: Date.now(), userType, name, email, phone, company, standard, serviceType, message };

    // Trigger the email notification using Nodemailer
    const emailSent = await sendRegistrationEmail(data);

    if (emailSent) {
      console.log(`Successfully sent registration notification for ${email}`);
    } else {
      console.log(`Failed to send email for ${email}, check Vercel environment variables.`);
    }

    return NextResponse.json({ success: true, message: 'Client registered successfully.', data }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
