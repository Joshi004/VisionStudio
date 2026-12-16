from __future__ import annotations

from pathlib import Path

import pytest

from app.core.data_folder import (
    MARKER,
    DataFolderUnavailable,
    data_folder_problem,
    require_data_folder,
)


def test_missing_marker_names_the_marker_and_the_mac_path(without_marker: Path) -> None:
    problem = data_folder_problem()
    assert problem is not None
    assert MARKER in problem
    assert "/Users/owner/VisionAIStdData/demo-lab" in problem
    with pytest.raises(DataFolderUnavailable):
        require_data_folder()


def test_marker_present_is_fine_and_leaves_no_probe(with_marker: Path) -> None:
    assert data_folder_problem() is None
    require_data_folder()
    assert list((with_marker / "tmp").iterdir()) == []


def test_no_tmp_folder_is_made_without_the_marker(without_marker: Path) -> None:
    tmp = without_marker / "tmp"
    if tmp.exists():
        tmp.rmdir()
    data_folder_problem()
    assert not tmp.exists()
