"""
Parser - UI 树解析与简化工具

功能:
- 解析 Android dump_hierarchy 返回的 XML
- 智能剪枝：移除冗余容器节点
- 保留关键属性：text、resource-id、content-desc、bounds
"""
from __future__ import annotations

import xml.etree.ElementTree as ET
from typing import Any, Dict, List, Optional


def _is_true(value: Optional[str]) -> bool:
    """判断字符串值是否为 'true'"""
    return str(value).lower() == "true"


def _has_meaningful_text(node: ET.Element) -> bool:
    """检查 UI 节点是否有有意义的文本内容"""
    return bool(
        (node.attrib.get("text") or "").strip()
        or (node.attrib.get("content-desc") or "").strip()
    )


def _is_interactive(node: ET.Element) -> bool:
    """判断 UI 节点是否是可交互的"""
    attrs = node.attrib
    return any([
        _is_true(attrs.get("clickable")),
        _is_true(attrs.get("scrollable")),
        _is_true(attrs.get("focusable")),
    ])


def _build_simplified_node(node: ET.Element) -> Optional[Dict[str, Any]]:
    """递归构建简化的 UI 树节点"""
    simplified_children: List[Dict[str, Any]] = []
    for child in list(node):
        simplified_child = _build_simplified_node(child)
        if simplified_child is not None:
            simplified_children.append(simplified_child)

    keep_self = _is_interactive(node) or _has_meaningful_text(node)
    has_useful_child = bool(simplified_children)

    if not keep_self and not has_useful_child:
        return None

    if not keep_self and has_useful_child:
        return {"children": simplified_children}

    output: Dict[str, Any] = {
        "text": (node.attrib.get("text") or "").strip(),
        "resource-id": (node.attrib.get("resource-id") or "").strip(),
        "content-desc": (node.attrib.get("content-desc") or "").strip(),
        "bounds": (node.attrib.get("bounds") or "").strip(),
    }

    output = {k: v for k, v in output.items() if v}
    if simplified_children:
        output["children"] = simplified_children

    return output


def _flatten_group_nodes(nodes: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """展平虚拟分组节点"""
    flattened: List[Dict[str, Any]] = []
    for node in nodes:
        if set(node.keys()) == {"children"}:
            flattened.extend(_flatten_group_nodes(node["children"]))
        else:
            if "children" in node:
                node["children"] = _flatten_group_nodes(node["children"])
            flattened.append(node)
    return flattened


def get_simplified_ui(xml_content: str) -> List[Dict[str, Any]]:
    """
    解析原始 Android XML 并返回简化的 UI 树

    Args:
        xml_content: dump_hierarchy 返回的原始 XML

    Returns:
        简化的 UI 元素列表
    """
    if not xml_content or not xml_content.strip():
        return []

    try:
        root = ET.fromstring(xml_content)
    except ET.ParseError as exc:
        raise ValueError(f"Invalid XML content: {exc}") from exc

    simplified_root = _build_simplified_node(root)
    if simplified_root is None:
        return []

    if set(simplified_root.keys()) == {"children"}:
        return _flatten_group_nodes(simplified_root["children"])
    return _flatten_group_nodes([simplified_root])
