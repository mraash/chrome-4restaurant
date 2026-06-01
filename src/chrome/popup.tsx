import { render } from 'preact';
import { useState, useEffect } from 'preact/hooks';
import type { ContextMenuAction } from '../shared/types';
import './popup.css';

type Mode = 'pieprasijums' | 'pavara';

function App() {
    const [mode, setMode] = useState<Mode>('pieprasijums');
    const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);

    useEffect(() => {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            const url = tabs[0]?.url ?? '';
            if (/pav(%c4%81|ā)ra/i.test(url) || /kopsavilkum/i.test(url)) {
                setMode('pavara');
            }
        });
    }, []);

    async function run(action: ContextMenuAction) {
        setStatus(null);
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (!tab?.id) throw new Error('Nav aktīvas lapas');

            try {
                await chrome.tabs.sendMessage(tab.id, { action });
            } catch {
                // Content script not yet loaded (page was open before extension loaded) — inject and retry.
                const files = (chrome.runtime.getManifest().content_scripts ?? [])
                    .flatMap(cs => cs.js ?? [])
                    .filter((f): f is string => typeof f === 'string');
                await chrome.scripting.executeScript({ target: { tabId: tab.id }, files });
                await chrome.tabs.sendMessage(tab.id, { action });
            }

            setStatus({ text: 'Izpildīts!' });
        } catch (e) {
            const msg = e instanceof Error ? e.message : String(e);
            setStatus({ text: msg, error: true });
        }
        setTimeout(() => setStatus(null), 3000);
    }

    return (
        <div class="popup">
            <div class="tabs">
                <button
                    class={mode === 'pieprasijums' ? 'tab active' : 'tab'}
                    onClick={() => setMode('pieprasijums')}
                >
                    Produktu pieprasījums
                </button>
                <button
                    class={mode === 'pavara' ? 'tab active' : 'tab'}
                    onClick={() => setMode('pavara')}
                >
                    Pavāra kopsavilkums
                </button>
            </div>

            <div class="actions">
                {mode === 'pieprasijums' ? (
                    <>
                        <button class="action-btn primary" onClick={() => run('group-products')}>
                            Apstrādāt pieprasījumu
                        </button>
                        <button class="action-btn" onClick={() => run('export-excel')}>
                            Eksportēt Excel
                        </button>
                        <button class="action-btn" onClick={() => run('export-horizon-with-quantity')}>
                            Horizon (ar daudzumu)
                        </button>
                        <button class="action-btn" onClick={() => run('export-horizon-codes-only')}>
                            Horizon (tikai kodi)
                        </button>
                    </>
                ) : (
                    <button class="action-btn primary" onClick={() => run('convert-chef-summary')}>
                        Pārveidot par Dienas kopsavilkumu
                    </button>
                )}
            </div>

            {status && (
                <div class={status.error ? 'status error' : 'status'}>
                    {status.text}
                </div>
            )}
        </div>
    );
}

const root = document.getElementById('app');
if (root) render(<App />, root);
