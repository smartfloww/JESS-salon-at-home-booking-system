'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarDays, LockKeyhole, LockKeyholeOpen } from 'lucide-react';

interface BlockedDate {
  blocked_date: string;
  reason: string | null;
}

function formatBlockedDate(date: string): string {
  return new Intl.DateTimeFormat('en-PH', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00.000Z`));
}

export function BlockedDates() {
  const router = useRouter();
  const [dates, setDates] = useState<BlockedDate[]>([]);
  const [date, setDate] = useState('');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [unblocking, setUnblocking] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadDates = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/admin/blocked-dates');
      const data = await response.json().catch(() => ({}));
      if (response.status === 401) {
        router.replace('/admin/login?next=/admin');
        return;
      }
      if (!response.ok) {
        setError(data.error || 'Could not load blocked dates.');
        return;
      }
      setDates(data.blockedDates ?? []);
    } catch {
      setError('Network error while loading blocked dates.');
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadDates();
  }, [loadDates]);

  async function blockDate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!date) {
      setError('Please select a date.');
      return;
    }

    setSaving(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/admin/blocked-dates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date, reason }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.status === 401) {
        router.replace('/admin/login?next=/admin');
        return;
      }
      if (!response.ok) {
        setError(data.error || 'Could not block this date.');
        return;
      }

      setDate('');
      setReason('');
      setNotice('Date blocked. Existing bookings on this date are unchanged.');
      await loadDates();
    } catch {
      setError('Network error while blocking this date.');
    } finally {
      setSaving(false);
    }
  }

  async function unblockDate(blockedDate: string) {
    setUnblocking(blockedDate);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/admin/blocked-dates', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: blockedDate }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.status === 401) {
        router.replace('/admin/login?next=/admin');
        return;
      }
      if (!response.ok) {
        setError(data.error || 'Could not unblock this date.');
        return;
      }

      setNotice('Date unblocked. New bookings can be made subject to availability.');
      await loadDates();
    } catch {
      setError('Network error while unblocking this date.');
    } finally {
      setUnblocking(null);
    }
  }

  return (
    <section className="blocked-dates" aria-label="Manage blocked dates">
      <form className="blocked-date-form" onSubmit={blockDate}>
        <div className="blocked-date-heading">
          <div className="blocked-date-icon"><CalendarDays size={19} aria-hidden="true" /></div>
          <div>
            <h2>Block a date</h2>
            <p>Customers won’t be able to start a new booking for this date.</p>
          </div>
        </div>
        <div className="blocked-date-fields">
          <div className="field">
            <label htmlFor="blocked-date">Date</label>
            <input
              id="blocked-date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="blocked-reason">Reason <span>(optional)</span></label>
            <input
              id="blocked-reason"
              type="text"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="e.g. Personal day"
            />
          </div>
          <button className="btn btn-primary blocked-date-submit" type="submit" disabled={saving}>
            <LockKeyhole size={15} aria-hidden="true" />
            {saving ? 'Blocking…' : 'Block date'}
          </button>
        </div>
      </form>

      {error && <div className="admin-config-err" role="alert">{error}</div>}
      {notice && <p className="blocked-date-notice" role="status">{notice}</p>}

      <div className="blocked-date-list-heading">
        <div>
          <h2>Blocked dates</h2>
          <p>{dates.length} {dates.length === 1 ? 'date' : 'dates'} unavailable for new bookings</p>
        </div>
      </div>

      {loading ? (
        <div className="admin-loading">Loading blocked dates…</div>
      ) : dates.length === 0 ? (
        <div className="admin-empty">No dates are blocked.</div>
      ) : (
        <ul className="blocked-date-list">
          {dates.map((item) => (
            <li className="blocked-date-item" key={item.blocked_date}>
              <div className="blocked-date-item-icon"><LockKeyhole size={16} aria-hidden="true" /></div>
              <div className="blocked-date-item-copy">
                <strong>{formatBlockedDate(item.blocked_date)}</strong>
                {item.reason && <span>{item.reason}</span>}
              </div>
              <button
                type="button"
                className="btn btn-ghost blocked-date-remove"
                onClick={() => void unblockDate(item.blocked_date)}
                disabled={unblocking !== null}
                aria-label={`Unblock ${formatBlockedDate(item.blocked_date)}`}
              >
                <LockKeyholeOpen size={15} aria-hidden="true" />
                {unblocking === item.blocked_date ? 'Unblocking…' : 'Unblock'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
