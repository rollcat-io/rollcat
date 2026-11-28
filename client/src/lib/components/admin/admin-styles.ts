export const CARD = 'rounded-[14px] border bg-[#0a0716]/72';
export const CELL = 'border-b border-white/3.5 px-4 py-3';
export const HEAD_CELL =
	'border-b border-white/5 px-4 py-2.5 text-left text-[12px] font-semibold tracking-[0.08em] text-muted-strong';
export const MONO = 'font-mono text-[13px] tabular-nums';
export const NUM = 'tabular-nums';
export const GHOST =
	'cursor-pointer rounded-[8px] border border-white/12 bg-transparent px-3.5 py-2 text-[13px] font-medium tracking-[0.08em] text-muted-strong no-underline transition-colors hover:border-ice/40 hover:text-white';
export const PRIMARY =
	'inline-block cursor-pointer rounded-[9px] border border-neon/45 bg-neon/10 px-5 py-3 text-[13px] font-bold tracking-[0.08em] text-neon no-underline';
export const GHOST_PRIMARY =
	'inline-block cursor-pointer rounded-[9px] border border-white/14 bg-transparent px-5 py-3 text-[13px] font-bold tracking-[0.08em] text-muted-strong no-underline';
export const TABLE = 'w-full border-collapse whitespace-nowrap text-[14px]';
export const GATE =
	'mx-auto mt-[12vh] w-[min(560px,100%)] rounded-[18px] border border-violet/22 bg-[#090614]/85 p-8 text-center shadow-[0_30px_90px_rgba(0,0,0,0.6),0_0_60px_rgba(164,92,255,0.07)] max-sm:mt-[8vh] max-sm:p-5.5';
export const GATE_TITLE =
	'mt-0 mb-3 font-display text-[clamp(24px,4vw,34px)] font-extrabold tracking-[0.06em] text-[#f2f4ff]';
export const GATE_COPY = 'mt-0 mb-6 text-[14px] leading-[1.65] text-muted-strong';

export function netClass(value: number): string {
	return value > 0 ? 'text-neon' : value < 0 ? 'text-hot' : 'text-[#dfe4ff]';
}

export function statusClass(status: string): string {
	if (status === 'won') return 'text-neon';
	if (status === 'lost') return 'text-hot';
	if (status === 'void') return 'text-muted';
	return 'text-warn';
}

export function withdrawalStatusClass(status: string): string {
	if (status === 'confirmed') return 'text-neon';
	if (status === 'failed') return 'text-hot';
	return 'text-warn';
}
