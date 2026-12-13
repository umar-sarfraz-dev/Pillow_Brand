export interface SearchQueryState<SortId extends string = string> {
  q?: string;
  sort?: SortId;
}

export function normalizeSearchText(
  value: string | null | undefined,
): string | undefined {
  const query = value?.trim();
  return query || undefined;
}

export function parseSearchQuery<SortId extends string>(
  searchParams: URLSearchParams,
  allowedSortIds: readonly SortId[],
): SearchQueryState<SortId> {
  const state: SearchQueryState<SortId> = {};
  const query = normalizeSearchText(searchParams.get("q"));
  const sort = allowedSortIds.find(
    (allowedSortId) => allowedSortId === searchParams.get("sort"),
  );

  if (query !== undefined) {
    state.q = query;
  }

  if (sort !== undefined) {
    state.sort = sort;
  }

  return state;
}

export function serializeSearchQuery<SortId extends string>(
  currentParams: URLSearchParams,
  state: SearchQueryState<SortId>,
  allowedSortIds: readonly SortId[],
): URLSearchParams {
  const searchParams = new URLSearchParams(currentParams);
  const query = normalizeSearchText(state.q);

  searchParams.delete("q");
  searchParams.delete("sort");

  if (query !== undefined) {
    searchParams.set("q", query);
  }

  if (
    state.sort !== undefined &&
    allowedSortIds.some((allowedSortId) => allowedSortId === state.sort)
  ) {
    searchParams.set("sort", state.sort);
  }

  return searchParams;
}
