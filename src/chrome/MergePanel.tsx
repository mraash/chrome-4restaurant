import { useEffect, useState } from 'preact/hooks';
import { openMergedRequest } from '../merge/open-merged-request';
import { findOpenRequests, type OpenRequest } from '../merge/open-requests';
import { formatDayLabel } from '../shared/dates';
import type { ProductRequest } from '../shared/types';

const MIN_REQUESTS = 2;

export function MergePanel({ onBack }: { onBack: () => void }) {
    const [items, setItems] = useState<OpenRequest[] | null>(null);
    const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        findOpenRequests()
            .then((found) => {
                setItems(found);
                setSelected(new Set(found.filter(i => i.request && !i.isDuplicate).map(i => i.tabId)));
            })
            .catch((err: unknown) => {
                setItems([]);
                setError(toMessage(err));
            });
    }, []);

    function toggle(tabId: number): void {
        setSelected((current) => {
            const next = new Set(current);
            if (!next.delete(tabId)) next.add(tabId);
            return next;
        });
    }

    async function merge(requests: ProductRequest[]): Promise<void> {
        try {
            await openMergedRequest(requests);
        } catch (err: unknown) {
            setError(toMessage(err));
        }
    }

    const requests = (items ?? [])
        .filter(item => selected.has(item.tabId))
        .map(item => item.request)
        .filter(request => request !== null);

    return (
        <div class="actions">
            {items === null && <div class="merge-message">Meklē atvērtos pieprasījumus…</div>}
            {items?.length === 0 && error === null && (
                <div class="merge-message">Nav atvērtu pieprasījumu</div>
            )}

            <div class="merge-list">
                {items?.map(item => (
                    <RequestItem
                        key={item.tabId}
                        item={item}
                        checked={selected.has(item.tabId)}
                        onToggle={() => toggle(item.tabId)}
                    />
                ))}
            </div>

            <button
                class="action-btn primary"
                disabled={requests.length < MIN_REQUESTS}
                onClick={() => void merge(requests)}
            >
                Apvienot
            </button>
            <button class="action-btn" onClick={onBack}>
                Atpakaļ
            </button>

            {error !== null && <div class="merge-message error">{error}</div>}
        </div>
    );
}

interface RequestItemProps {
    item: OpenRequest;
    checked: boolean;
    onToggle: () => void;
}

function RequestItem({ item, checked, onToggle }: RequestItemProps) {
    const { request } = item;
    return (
        <label class={request ? 'merge-item' : 'merge-item disabled'}>
            <input type="checkbox" checked={checked} disabled={request === null} onChange={onToggle} />
            <div>
                <div class="merge-item-title">{request ? formatDayLabel(request.date) : item.tabTitle}</div>
                <div class={item.error ? 'merge-item-detail error' : 'merge-item-detail'}>
                    {item.error ?? request?.title}
                </div>
                {item.isDuplicate && <div class="merge-item-detail error">Dublikāts</div>}
            </div>
        </label>
    );
}

function toMessage(err: unknown): string {
    return err instanceof Error ? err.message : String(err);
}
