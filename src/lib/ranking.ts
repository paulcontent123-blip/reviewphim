/** Số đánh giá tối thiểu để vào Top 10 (Q12, quyết định tạm của người phát triển). */
export const TOP_MIN_VOTES = 5;

export const isRanked = (votes: number) => votes >= TOP_MIN_VOTES;
