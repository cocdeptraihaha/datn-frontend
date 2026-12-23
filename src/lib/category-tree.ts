export interface CategoryTreeSource {
  id: number;
  name: string;
  slug: string;
  parent_id?: number | null;
}

export interface CategoryRow<T extends CategoryTreeSource> {
  category: T;
  depth: number;
  hasChildren: boolean;
  expanded: boolean;
}

export interface CategoryTreeNode<T extends CategoryTreeSource> {
  row: CategoryRow<T>;
  children: CategoryTreeNode<T>[];
}

const COMBINING_DIACRITICS = /[\u0300-\u036f]/g;

function foldCategoryText(value: string): string {
  return value
    .normalize("NFD")
    .replace(COMBINING_DIACRITICS, "")
    .toLowerCase()
    .replace(/đ/g, "d");
}

export function buildCategoryRows<T extends CategoryTreeSource>(
  categories: readonly T[],
  expandedIds: ReadonlySet<number>,
  search: string,
): CategoryRow<T>[] {
  const rows: CategoryRow<T>[] = [];

  const byId = new Map<number, T>();
  const ordered: T[] = [];
  for (const category of categories) {
    if (byId.has(category.id)) continue;
    byId.set(category.id, category);
    ordered.push(category);
  }
  if (ordered.length === 0) return rows;

  const childrenByParent = new Map<number, T[]>();
  const roots: T[] = [];
  for (const category of ordered) {
    const parentId = category.parent_id;
    if (
      typeof parentId !== "number" ||
      parentId === category.id ||
      !byId.has(parentId)
    ) {
      roots.push(category);
      continue;
    }
    const siblings = childrenByParent.get(parentId);
    if (siblings) {
      siblings.push(category);
    } else {
      childrenByParent.set(parentId, [category]);
    }
  }

  const query = foldCategoryText(search.trim());
  const isSearching = query.length > 0;

  const visibleIds = new Set<number>();
  if (isSearching) {
    for (const category of ordered) {
      if (foldCategoryText(category.name).includes(query)) {
        visibleIds.add(category.id);
      }
    }
    for (const matchId of Array.from(visibleIds)) {
      let currentId: number | null = matchId;
      const guard = new Set<number>();
      while (
        currentId !== null &&
        byId.has(currentId) &&
        !guard.has(currentId)
      ) {
        guard.add(currentId);
        visibleIds.add(currentId);
        const current = byId.get(currentId);
        if (!current) break;
        const parentId = current.parent_id;
        if (
          typeof parentId !== "number" ||
          parentId === current.id ||
          !byId.has(parentId)
        ) {
          break;
        }
        currentId = parentId;
      }
    }
    if (visibleIds.size === 0) return rows;
  }

  const childrenFor = (category: T): T[] => {
    const children = childrenByParent.get(category.id);
    if (!children) return [];
    if (!isSearching) return children;
    return children.filter((child) => visibleIds.has(child.id));
  };

  const displayRoots: T[] = [];
  if (isSearching) {
    for (const category of ordered) {
      if (!visibleIds.has(category.id)) continue;
      const parentId = category.parent_id;
      if (
        typeof parentId !== "number" ||
        parentId === category.id ||
        !byId.has(parentId) ||
        !visibleIds.has(parentId)
      ) {
        displayRoots.push(category);
      }
    }
  } else {
    displayRoots.push(...roots);
    const reachable = new Set<number>();
    const markReachable = (start: T) => {
      const stack: T[] = [start];
      while (stack.length > 0) {
        const node = stack.pop();
        if (!node || reachable.has(node.id)) continue;
        reachable.add(node.id);
        const children = childrenByParent.get(node.id);
        if (!children) continue;
        for (const child of children) stack.push(child);
      }
    };
    for (const root of roots) markReachable(root);
    for (const category of ordered) {
      if (reachable.has(category.id)) continue;
      displayRoots.push(category);
      markReachable(category);
    }
  }

  const traversed = new Set<number>();
  const walk = (category: T, depth: number) => {
    if (traversed.has(category.id)) return;
    traversed.add(category.id);
    const children = childrenFor(category);
    const hasChildren = children.length > 0;
    const expanded = isSearching ? hasChildren : expandedIds.has(category.id);
    rows.push({ category, depth, hasChildren, expanded });
    if (!isSearching && !expandedIds.has(category.id)) return;
    for (const child of children) walk(child, depth + 1);
  };

  for (const root of displayRoots) walk(root, 0);

  if (isSearching) {
    for (const category of ordered) {
      if (!visibleIds.has(category.id) || traversed.has(category.id)) continue;
      walk(category, 0);
    }
  }

  return rows;
}

export function getCategoryExpansionIds<T extends CategoryTreeSource>(
  categories: readonly T[],
  categoryId: number | null | undefined,
): Set<number> {
  const ids = new Set<number>();
  if (typeof categoryId !== "number") return ids;

  const byId = new Map<number, T>();
  for (const category of categories) {
    if (!byId.has(category.id)) byId.set(category.id, category);
  }

  let currentId: number | null | undefined = categoryId;
  while (typeof currentId === "number" && !ids.has(currentId)) {
    const current = byId.get(currentId);
    if (!current) break;
    ids.add(current.id);
    const parentId = current.parent_id;
    if (typeof parentId !== "number" || parentId === current.id) break;
    currentId = parentId;
  }

  return ids;
}

export function nestCategoryRows<T extends CategoryTreeSource>(
  rows: readonly CategoryRow<T>[],
): CategoryTreeNode<T>[] {
  const roots: CategoryTreeNode<T>[] = [];
  const stack: CategoryTreeNode<T>[] = [];

  for (const row of rows) {
    const node: CategoryTreeNode<T> = { row, children: [] };
    while (stack.length > 0 && stack[stack.length - 1].row.depth >= row.depth) {
      stack.pop();
    }
    const parent = stack[stack.length - 1];
    if (parent) {
      parent.children.push(node);
    } else {
      roots.push(node);
    }
    stack.push(node);
  }

  return roots;
}
