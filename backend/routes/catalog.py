from fastapi import APIRouter, HTTPException, Query, Request

from app.schema import (
    CategoriesResponse,
    CategoryInfo,
    ProductsResponse,
    SelectProductRequest,
    SelectProductResponse,
)
from core.catalog import resolve_category, to_product_item

router = APIRouter(tags=["catalog"])


@router.get("/categories", response_model=CategoriesResponse)
def get_categories(request: Request) -> CategoriesResponse:
    categories = [CategoryInfo(**cat) for cat in request.app.state.categories]
    return CategoriesResponse(
        source=request.app.state.catalog_source,
        totalProducts=len(request.app.state.words),
        categories=categories,
        samplePrefixes=request.app.state.sample_prefixes,
    )


@router.get("/products", response_model=ProductsResponse)
def list_products(
    request: Request,
    category: str = "all",
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=12, ge=1, le=48),
) -> ProductsResponse:
    canonical, _, words = resolve_category(request.app, category)
    pool = request.app.state.showcase_products if canonical == "all" else words
    slice_names = pool[offset : offset + limit]
    items = [to_product_item(request.app.state.catalog_items, name) for name in slice_names]
    return ProductsResponse(
        category=canonical,
        total=len(pool),
        offset=offset,
        limit=limit,
        items=items,
    )


@router.post("/products/select", response_model=SelectProductResponse)
def select_product(payload: SelectProductRequest, request: Request) -> SelectProductResponse:
    name = payload.name.strip().lower()
    new_freq = request.app.state.trie.bump_freq(name, payload.boost)
    if new_freq is None:
        raise HTTPException(status_code=404, detail=f"Product not found: {payload.name}")

    request.app.state.freqs[name] = new_freq
    cat_name = (request.app.state.catalog_items.get(name) or {}).get("category")
    if cat_name and cat_name in request.app.state.category_tries:
        request.app.state.category_tries[cat_name].bump_freq(name, payload.boost)

    return SelectProductResponse(name=name, freq=new_freq)
