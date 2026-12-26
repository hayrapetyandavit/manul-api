import { BookingNotification } from '../notification.types';
import { bookingEmail } from './booking-email';

describe('bookingEmail', () => {
  const notification: BookingNotification = {
    topic: 'booking.accepted',
    recipient: {
      userId: 1,
      email: 'olga@example.com',
      firstName: 'Olga',
      party: 'owner',
    },
    otherPartyName: 'Sam',
    booking: {
      id: 5,
      petName: 'Milo',
      serviceName: 'Walking',
      startTime: new Date('2027-01-01T06:00:00Z'),
      endTime: new Date('2027-01-01T08:00:00Z'),
      timezone: 'Asia/Yerevan',
    },
  };

  it('shows the visit in the sitter timezone and links to the booking', () => {
    const email = bookingEmail(notification, 'https://manul.test/');

    expect(email.subject).toBe('Your booking for Milo is accepted');
    expect(email.text).toBe(
      [
        'Hi Olga,',
        'Sam accepted your request to look after Milo.',
        'Pet: Milo\nService: Walking\nWhen: Fri, Jan 1, 2027, 10:00 AM to 12:00 PM (Asia/Yerevan)',
        'View the booking: https://manul.test/bookings/5',
      ].join('\n\n'),
    );
    expect(email.html).toContain('href="https://manul.test/bookings/5"');
  });

  it('names both days when the visit ends on another one', () => {
    const { text } = bookingEmail(
      {
        ...notification,
        booking: {
          ...notification.booking,
          endTime: new Date('2027-01-02T08:00:00Z'),
        },
      },
      'https://manul.test',
    );

    expect(text).toContain('10:00 AM to Sat, Jan 2, 2027, 12:00 PM');
  });

  it.each([
    ['booking.created', 'New sitting request for Milo', 'The owner would like'],
    ['booking.cancelled', 'Booking for Milo was cancelled', 'The owner cancel'],
  ] as const)('words %s for a sitter', (topic, subject, message) => {
    const email = bookingEmail(
      {
        ...notification,
        topic,
        recipient: {
          ...notification.recipient,
          firstName: null,
          party: 'sitter',
        },
        otherPartyName: null,
      },
      'https://manul.test',
    );

    expect(email.subject).toBe(subject);
    expect(email.text).toMatch(/^Hi,\n/);
    expect(email.text).toContain(message);
    expect(email.text).toContain('https://manul.test/sitter/bookings/5');
  });

  it('tells the owner that a request was declined', () => {
    const email = bookingEmail(
      { ...notification, topic: 'booking.declined' },
      'https://manul.test',
    );

    expect(email.subject).toBe('Your request for Milo was declined');
  });

  it('escapes user text in HTML and keeps the subject on one line', () => {
    const email = bookingEmail(
      {
        ...notification,
        otherPartyName: '<a href="https://evil.test">Sam</a>',
        booking: { ...notification.booking, petName: 'Mi\r\nlo & <b>' },
      },
      'https://manul.test',
    );

    expect(email.subject).toBe('Your booking for Mi lo & <b> is accepted');
    expect(email.html).not.toContain('<a href="https://evil.test">');
    expect(email.html).toContain('lo &amp; &lt;b&gt;');
  });
});
