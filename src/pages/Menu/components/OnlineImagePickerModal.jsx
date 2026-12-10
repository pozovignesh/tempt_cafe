import React, { useEffect, useRef, useState } from 'react';
import { Alert, Button, Empty, Input, Modal, Space, Spin, message } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { compressImageFile } from '../../../js/utils/images.js';
import { useBackClose } from '../../../js/utils/backClose.js';

const PNG_LIMIT = 50;
const ALL_LIMIT = 30;
const SEARCH_URL = 'https://commons.wikimedia.org/w/api.php';

/** Download an online image and turn it into a small local data URL. */
const downloadImage = async (src) => {
    const res = await fetch(src, { mode: 'cors', referrerPolicy: 'no-referrer' });
    if (!res.ok)
        throw new Error('Download failed');
    const blob = await res.blob();
    if (!blob.type.startsWith('image/'))
        throw new Error('Not an image');
    return compressImageFile(blob, 360);
};

const toItem = (page) => {
    const info = page?.imageinfo?.[0] ?? {};
    const title = String(page?.title ?? '').replace(/^File:/i, '').replace(/\.[a-z0-9]+$/i, '');
    return {
        id: String(page?.pageid ?? title),
        title,
        thumbnail: info.thumburl || info.url || '',
        url: info.url || info.thumburl || '',
        mime: String(info.mime ?? ''),
        index: page?.index ?? 0,
    };
};

/** Browse free-licence PNG images online and pick one for a product. */
export const OnlineImagePickerModal = ({ open, initialQuery = '', onCancel, onSelect }) => {
    const [query, setQuery] = useState('');
    const [pngOnly, setPngOnly] = useState(true);
    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [savingId, setSavingId] = useState('');
    const [hasMore, setHasMore] = useState(false);
    const [noMore, setNoMore] = useState(false);
    const [error, setError] = useState('');
    const requestRef = useRef(0);
    const continueRef = useRef(null);
    const modeRef = useRef('png');
    const queryRef = useRef('');

    useBackClose(open, onCancel);

    /** Fetch one page of results. append=true adds to the current list. */
    const fetchPage = async ({ text, append, png, useContinue }) => {
        const q = String(text ?? '').trim();
        if (!q)
            return;
        const rid = ++requestRef.current;
        if (append)
            setLoadingMore(true);
        else
            setLoading(true);
        setError('');
        try {
            const params = new URLSearchParams({
                action: 'query',
                format: 'json',
                origin: '*',
                generator: 'search',
                gsrsearch: png ? `filemime:image/png ${q}` : q,
                gsrnamespace: '6',
                gsrlimit: String(png ? PNG_LIMIT : ALL_LIMIT),
                prop: 'imageinfo',
                iiprop: 'url|mime',
                iiurlwidth: '400',
            });
            if (useContinue && continueRef.current) {
                Object.entries(continueRef.current).forEach(([key, value]) => {
                    params.set(key, String(value));
                });
            }
            const res = await fetch(`${SEARCH_URL}?${params.toString()}`);
            if (!res.ok)
                throw new Error('Search failed');
            const data = await res.json();
            if (rid !== requestRef.current)
                return;
            const pages = Object.values(data?.query?.pages ?? {});
            const items = pages
                .map(toItem)
                .filter((i) => i.thumbnail)
                .sort((a, b) => a.index - b.index);
            continueRef.current = data?.continue ?? null;
            const more = Boolean(data?.continue);
            setHasMore(more);
            if (!more)
                setNoMore(true);
            setResults((prev) => {
                if (!append)
                    return items;
                const seen = new Set(prev.map((i) => i.id));
                return [...prev, ...items.filter((i) => !seen.has(i.id))];
            });
        }
        catch {
            if (rid !== requestRef.current)
                return;
            setError('Could not reach the online image search. Check the internet connection.');
            if (!append)
                setResults([]);
        }
        finally {
            if (rid === requestRef.current) {
                setLoading(false);
                setLoadingMore(false);
            }
        }
    };

    const startSearch = (text) => {
        const q = String(text ?? '').trim();
        if (!q)
            return;
        queryRef.current = q;
        modeRef.current = 'png';
        continueRef.current = null;
        setPngOnly(true);
        setNoMore(false);
        setHasMore(false);
        setResults([]);
        fetchPage({ text: q, append: false, png: true, useContinue: false });
    };

    useEffect(() => {
        if (!open)
            return;
        const q = String(initialQuery ?? '').trim();
        setQuery(q);
        setResults([]);
        setSavingId('');
        setError('');
        setNoMore(false);
        setHasMore(false);
        continueRef.current = null;
        modeRef.current = 'png';
        setPngOnly(true);
        if (q)
            startSearch(q);
    }, [open]);

    const loadMore = () => {
        if (loading || loadingMore)
            return;
        if (hasMore) {
            fetchPage({
                text: queryRef.current,
                append: true,
                png: modeRef.current === 'png',
                useContinue: true,
            });
            return;
        }
        if (modeRef.current === 'png') {
            // No more PNG files: continue with the other image types.
            modeRef.current = 'all';
            continueRef.current = null;
            setPngOnly(false);
            setNoMore(false);
            fetchPage({ text: queryRef.current, append: true, png: false, useContinue: false });
            return;
        }
        setNoMore(true);
    };

    const handlePick = async (item) => {
        if (savingId)
            return;
        setSavingId(item.id);
        try {
            let dataUrl = '';
            const sources = [item.thumbnail, item.url].filter(Boolean);
            for (const src of sources) {
                try {
                    dataUrl = await downloadImage(src);
                    break;
                }
                catch {
                    // Try the next source of the same image.
                }
            }
            if (!dataUrl)
                throw new Error('No image data');
            onSelect(dataUrl);
            message.success('Online image added');
        }
        catch {
            message.error('Could not download this image. Try another one.');
        }
        finally {
            setSavingId('');
        }
    };

    const runSearch = (value) => {
        setQuery(value);
        startSearch(value);
    };

    const switchToAllFormats = () => {
        modeRef.current = 'all';
        continueRef.current = null;
        setPngOnly(false);
        setNoMore(false);
        setHasMore(false);
        setResults([]);
        fetchPage({ text: query, append: false, png: false, useContinue: false });
    };

    return (<Modal open={open} title="Browse Images Online" onCancel={onCancel} footer={null} width={760} destroyOnClose>
      <Space direction="vertical" size={12} className="w-full">
        <Input.Search
          allowClear
          value={query}
          placeholder="Search image, e.g. Filter Coffee"
          enterButton={<SearchOutlined />}
          onChange={(e) => setQuery(e.target.value)}
          onSearch={runSearch}
        />

        <div className="online-img-hint">
          Free images from Wikimedia Commons. PNG images come first. Tap an image to use it for this product.
        </div>

        {error && <Alert type="warning" showIcon message={error}/>}

        {loading ? (<div className="online-img-loading">
            <Spin />
          </div>) : results.length === 0 ? (<Empty description={query ? `No ${pngOnly ? 'PNG' : ''} image for "${query}"` : 'Type a name and search'}>
            {query && pngOnly && (<Button size="small" onClick={switchToAllFormats}>
                Search all image types
              </Button>)}
          </Empty>) : (<div className="online-img-grid">
            {results.map((item) => (<button
                type="button"
                key={item.id}
                className="online-img-tile"
                title={item.title || 'Online image'}
                onClick={() => handlePick(item)}
              >
                <img
                  src={item.thumbnail}
                  alt={item.title || 'Online image'}
                  loading="lazy"
                  onError={(e) => {
                      const el = e.currentTarget;
                      if (el.dataset.fallback === '1')
                          return;
                      el.dataset.fallback = '1';
                      el.src = item.url;
                  }}
                />
                {savingId === item.id && (<span className="online-img-tile__spin">
                    <Spin size="small"/>
                  </span>)}
              </button>))}
          </div>)}

        {results.length > 0 && !loading && !noMore && (<Button block loading={loadingMore} onClick={loadMore}>
            Load more images
          </Button>)}
        {results.length > 0 && !loading && noMore && (<div className="online-img-hint">
            No more images for this search.
          </div>)}
      </Space>
    </Modal>);
};
