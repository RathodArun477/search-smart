from .benchmark import router as benchmark_router
from .catalog import router as catalog_router
from .health import router as health_router
from .search import router as search_router

__all__ = ["benchmark_router", "catalog_router", "health_router", "search_router"]
