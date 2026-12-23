import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { PortalErrorDescription } from '@/lib/api/describe-error';
import type { StorageData } from '@/lib/storage/parseVOSpaceXML';
import { SessionQuotaPanel, SessionQuotaWidgetImpl } from './sessionQuotaWidget';
import { StorageDetailsPanel, UserStorageWidgetImpl } from './userStorageWidget';

const error: PortalErrorDescription = {
  kind: 'not-found',
  title: 'Home folder not found for admin',
  advice: 'Contact support.',
  detail: 'NodeNotFound: vos://x~cavern/home/admin (HTTP 404)',
};
const GB = 1e9;
const data: StorageData = { size: GB, quota: 10 * GB, usage: 10, date: null };
const noop = () => {};

describe('StorageDetailsPanel', () => {
  it('shows only the error when nothing was ever loaded', () => {
    const html = renderToStaticMarkup(<StorageDetailsPanel error={error} onRetry={noop} />);
    expect(html).toContain(error.title);
    expect(html).toContain(error.detail);
    expect(html).toContain('Try again');
    expect(html).not.toContain('out of date');
    expect(html).not.toContain('No storage data');
  });

  it('shows the error above older numbers and marks them out of date', () => {
    const html = renderToStaticMarkup(<StorageDetailsPanel error={error} data={data} />);
    expect(html).toContain('out of date');
    expect(html.indexOf(error.title)).toBeLessThan(html.indexOf('10% full'));
    expect(html).toContain('1.00 GB / 10.0 GB');
  });

  it.each([
    ['production', 169496520337, 200000000000, '85% full', '169.5 GB / 200.0 GB'],
    ['test bed', 59014, 10737418240, '&lt;0.1% full', '59.0 KB / 10.7 GB'],
  ])('shows real %s numbers in decimal units', (_name, size, quota, pct, amounts) => {
    const usage = (size / quota) * 100;
    const html = renderToStaticMarkup(
      <StorageDetailsPanel data={{ size, quota, usage, date: null }} />,
    );
    expect(html).toContain(pct);
    expect(html).toContain(amounts);
  });

  it('names a missing quota instead of showing 0 B', () => {
    const html = renderToStaticMarkup(
      <StorageDetailsPanel data={{ ...data, quota: null, usage: null }} />,
    );
    expect(html).toContain('1.00 GB used');
    expect(html).toContain('no quota reported');
    expect(html).not.toContain('% full');
    expect(html).not.toContain('Available');
  });

  it('names a missing size', () => {
    const html = renderToStaticMarkup(
      <StorageDetailsPanel data={{ ...data, size: null, quota: null, usage: null }} />,
    );
    expect(html).toContain('Usage not reported');
    expect(html).not.toContain('0 B');
  });

  it('shows an empty home folder as really empty', () => {
    const html = renderToStaticMarkup(
      <StorageDetailsPanel data={{ ...data, size: 0, usage: 0 }} />,
    );
    expect(html).toContain('0.0% full');
    expect(html).toContain('0 B / 10.0 GB');
  });
});

describe('header rings', () => {
  it('announce the error and draw the warning icon', () => {
    for (const html of [
      renderToStaticMarkup(<UserStorageWidgetImpl error={error} />),
      renderToStaticMarkup(<SessionQuotaWidgetImpl error={error} />),
    ]) {
      expect(html).toContain(`unavailable. ${error.title}`);
      expect(html).toContain('PriorityHighIcon');
    }
  });

  it('show loading rather than an old error while loading', () => {
    const html = renderToStaticMarkup(<UserStorageWidgetImpl error={error} isLoading />);
    expect(html).toContain('Home Storage, loading');
    expect(html).not.toContain('PriorityHighIcon');
  });
});

describe('SessionQuotaPanel', () => {
  const base = { max: 3, isLoading: false, isFetching: false, onClose: noop };

  it('does not claim 0 sessions when the count is unknown', () => {
    const html = renderToStaticMarkup(<SessionQuotaPanel {...base} error={error} />);
    expect(html).toContain(error.title);
    expect(html).not.toContain('0 / 3');
  });

  it('keeps a known count, marked out of date', () => {
    const html = renderToStaticMarkup(<SessionQuotaPanel {...base} count={0} error={error} />);
    expect(html).toContain('0 / 3');
    expect(html).toContain('out of date');
  });
});
