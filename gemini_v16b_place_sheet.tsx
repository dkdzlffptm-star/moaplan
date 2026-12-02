import React, { useState, useEffect, useCallback } from 'react';
import { PlaceInput, PlaceCategory } from '../../types';
// 기존 검색 함수 import (프로젝트 내 searchPlaces / searchOverseasPlaces / searchKakaoPlaces 등)
import { searchOverseasPlaces, searchKakaoPlaces, PlaceSearchResult } from '../../lib/placeSearch';

interface PlaceSheetProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: PlaceInput) => Promise<void> | void;
  initialPlace?: Partial<PlaceInput> | null;
  dayIndex: number;
  overseas?: boolean;
}

/**
 * 검색 결과에서 현지어(비한글: 일본어/영어/현지 문자) 주소를 추출하여 local_address 기본값으로 제안
 */
function extractLocalAddress(item: PlaceSearchResult): string {
  if (item.local_address && item.local_address.trim()) {
    return item.local_address.trim();
  }
  const candidate = [item.local_name, item.raw_address || item.address]
    .filter(Boolean)
    .join(', ')
    .trim();

  // 주소 문자열에 한글이 없고 라틴/일본어/중국어 등 현지 문자가 포함된 경우에만 현지어 주소로 채움
  const hasHangul = /[가-힣]/.test(candidate);
  if (!hasHangul && candidate.length > 0) {
    return candidate;
  }
  return '';
}

export function PlaceSheet({
  open,
  onClose,
  onSubmit,
  initialPlace,
  overseas = false,
}: PlaceSheetProps) {
  const [query, setQuery] = useState('');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [localAddress, setLocalAddress] = useState('');
  const [category, setCategory] = useState<PlaceCategory>('spot');
  const [lat, setLat] = useState<number | undefined>(undefined);
  const [lng, setLng] = useState<number | undefined>(undefined);

  const [overseasResults, setOverseasResults] = useState<PlaceSearchResult[]>([]);
  const [domesticResults, setDomesticResults] = useState<PlaceSearchResult[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialPlace) {
      setName(initialPlace.name ?? '');
      setAddress(initialPlace.address ?? '');
      setLocalAddress(initialPlace.local_address ?? '');
      setCategory(initialPlace.category ?? 'spot');
      setLat(initialPlace.lat);
      setLng(initialPlace.lng);
    } else {
      setQuery('');
      setName('');
      setAddress('');
      setLocalAddress('');
      setCategory('spot');
      setLat(undefined);
      setLng(undefined);
    }
  }, [initialPlace, open]);

  const runSearch = useCallback(
    async (keyword: string) => {
      const trimmed = keyword.trim();
      if (!trimmed) {
        setOverseasResults([]);
        setDomesticResults([]);
        return;
      }

      setLoading(true);
      try {
        if (overseas) {
          // 해외 일정일 때는 Photon/Nominatim/Wikidata(해외 소스)를 최우선으로 실행
          const [globalRes, kakaoRes] = await Promise.all([
            searchOverseasPlaces(trimmed).catch(() => []),
            searchKakaoPlaces(trimmed).catch(() => []),
          ]);
          setOverseasResults(globalRes);
          setDomesticResults(kakaoRes);
        } else {
          // 국내 일정일 때는 기존대로 카카오(국내) 우선
          const kakaoRes = await searchKakaoPlaces(trimmed).catch(() => []);
          setDomesticResults(kakaoRes);
          setOverseasResults([]);
        }
      } finally {
        setLoading(false);
      }
    },
    [overseas]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      runSearch(query);
    }, 300);
    return () => clearTimeout(timer);
  }, [query, runSearch]);

  const handleSelectResult = (item: PlaceSearchResult) => {
    setName(item.name);
    setAddress(item.address || '');
    setLocalAddress(extractLocalAddress(item));
    if (item.category) setCategory(item.category);
    if (typeof item.lat === 'number') setLat(item.lat);
    if (typeof item.lng === 'number') setLng(item.lng);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await onSubmit({
      name: name.trim(),
      address: address.trim(),
      local_address: localAddress.trim() || undefined,
      category,
      lat,
      lng,
    });
    onClose();
  };

  if (!open) return null;

  return (
    <div data-testid="place-sheet" className="fixed inset-0 z-50 flex flex-col justify-end bg-black/40">
      <div className="max-h-[90vh] overflow-y-auto rounded-t-2xl bg-white p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">장소 추가</h2>
          <button type="button" onClick={onClose} aria-label="닫기" className="p-1 text-slate-500">
            ✕
          </button>
        </div>

        <input
          data-testid="place-search-input"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={overseas ? '해외 장소명·영문명·현지어 검색' : '장소명 또는 주소 검색'}
          className="w-full rounded-xl border border-blue-500 px-3.5 py-2.5 text-sm outline-none"
        />

        {loading && <p className="mt-3 text-xs text-slate-400">장소를 찾고 있어요...</p>}

        {/* 해외 일정일 때: 해외 장소 검색 결과를 최상단(1순위)에 배치 */}
        {overseas && overseasResults.length > 0 && (
          <div className="mt-4" data-testid="overseas-search-results">
            <p className="mb-2 text-xs font-semibold text-blue-600">해외 장소 검색 결과</p>
            <ul className="divide-y divide-slate-100">
              {overseasResults.map((item, idx) => (
                <li key={`ov-${idx}`} className="flex items-center justify-between py-2.5">
                  <div className="pr-2">
                    <p className="text-sm font-semibold text-slate-900">{item.name}</p>
                    <p className="text-xs text-slate-500">{item.address}</p>
                    {extractLocalAddress(item) && (
                      <p className="mt-0.5 text-[11px] text-blue-600">
                        현지어: {extractLocalAddress(item)}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectResult(item)}
                    className="shrink-0 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-600"
                  >
                    선택
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* 국내 카카오 결과 (해외 일정이면 하단 보조 섹션으로 분리) */}
        {domesticResults.length > 0 && (
          <div className="mt-4" data-testid="domestic-search-results">
            <p className="mb-2 text-xs font-semibold text-slate-400">
              {overseas ? '국내 카카오 결과 (참고용)' : '카카오맵 검색 결과'}
            </p>
            <ul className="divide-y divide-slate-100">
              {domesticResults.map((item, idx) => (
                <li key={`kr-${idx}`} className="flex items-center justify-between py-2.5">
                  <div className="pr-2">
                    <p className="text-sm font-semibold text-slate-900">{item.name}</p>
                    <p className="text-xs text-slate-500">{item.address}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectResult(item)}
                    className="shrink-0 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600"
                  >
                    선택
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* 직접 입력 및 현지어 주소 강조 폼 */}
        <form onSubmit={handleFormSubmit} className="mt-5 space-y-3 border-t border-slate-100 pt-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">장소 이름 *</label>
            <input
              data-testid="place-name-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="예: 도톤보리 글리코상"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">주소 (한국어/기본)</label>
            <input
              data-testid="place-address-input"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="예: 일본 오사카시 주오구 도톤보리"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          {/* 해외 일정이면 현지어 주소를 눈에 띄게 강조 */}
          <div
            className={
              overseas
                ? 'rounded-xl border border-amber-200 bg-amber-50/70 p-3'
                : ''
            }
          >
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-800">
                현지어 주소 {overseas && <span className="text-amber-700">(기사님 보여주기용 권장)</span>}
              </label>
              {overseas && !localAddress && (
                <span className="text-[11px] font-medium text-amber-700">미입력 시 한국어 주소 표시</span>
              )}
            </div>
            <input
              data-testid="place-local-address-input"
              type="text"
              value={localAddress}
              onChange={(e) => setLocalAddress(e.target.value)}
              placeholder={
                overseas
                  ? '예: 大阪府大阪市中央区道頓堀 (자동 입력 또는 붙여넣기)'
                  : '해외 장소일 때 현지어 주소 입력'
              }
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            data-testid="place-submit-btn"
            className="w-full rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white"
          >
            일정에 장소 담기
          </button>
        </form>
      </div>
    </div>
  );
}