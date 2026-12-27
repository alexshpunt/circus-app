var MarkdownSerializer = function () {
  function MarkdownSerializer(nodes, marks) {
    var options = arguments.length > 2 && arguments[2] !== undefined ? arguments[2] : {};
    _classCallCheck(this, MarkdownSerializer);
    this.nodes = nodes;
    this.marks = marks;
    this.options = options;
  }
  return _createClass(MarkdownSerializer, [{
    key: "serialize",
    value: function serialize(content) {
      var options = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : {};
      options = Object.assign({}, this.options, options);
      var state = new MarkdownSerializerState(this.nodes, this.marks, options);
      state.renderContent(content);
      return state.out;
    }
  }]);
}();
var defaultMarkdownSerializer = new MarkdownSerializer({
  blockquote: function blockquote(state, node) {
    state.wrapBlock("> ", null, node, function () {
      return state.renderContent(node);
    });
  },
  code_block: function code_block(state, node) {
    var backticks = node.textContent.match(/`{3,}/gm);
    var fence = backticks ? backticks.sort().slice(-1)[0] + "`" : "```";
    state.write(fence + (node.attrs.params || "") + "\n");
    state.text(node.textContent, false);
    state.write("\n");
    state.write(fence);
    state.closeBlock(node);
  },
  heading: function heading(state, node) {
    state.write(state.repeat("#", node.attrs.level) + " ");
    state.renderInline(node, false);
    state.closeBlock(node);
  },
  horizontal_rule: function horizontal_rule(state, node) {
    state.write(node.attrs.markup || "---");
    state.closeBlock(node);
  },
  bullet_list: function bullet_list(state, node) {
    state.renderList(node, "  ", function () {
      return (node.attrs.bullet || "*") + " ";
    });
  },
  ordered_list: function ordered_list(state, node) {
    var _a;
    var start = (_a = node.attrs.order) !== null && _a !== void 0 ? _a : 1;
    var maxW = String(start + node.childCount - 1).length;
    var space = state.repeat(" ", maxW + 2);
    state.renderList(node, space, function (i) {
      var nStr = String(start + i);
      return state.repeat(" ", maxW - nStr.length) + nStr + ". ";
    });
  },
  list_item: function list_item(state, node) {
    state.renderContent(node);
  },
  paragraph: function paragraph(state, node) {
    state.renderInline(node);
    state.closeBlock(node);
  },
  image: function image(state, node) {
    state.write("![" + state.esc(node.attrs.alt || "") + "](" + node.attrs.src.replace(/[\(\)]/g, "\\$&") + (node.attrs.title ? ' "' + node.attrs.title.replace(/"/g, '\\"') + '"' : "") + ")");
  },
  hard_break: function hard_break(state, node, parent, index) {
    for (var i = index + 1; i < parent.childCount; i++) if (parent.child(i).type != node.type) {
      state.write("\\\n");
      return;
    }
  },
  text: function text(state, node) {
    state.text(node.text, !state.inAutolink);
  }
}, {
  em: {
    open: "*",
    close: "*",
    mixable: true,
    expelEnclosingWhitespace: true
  },
  strong: {
    open: "**",
    close: "**",
    mixable: true,
    expelEnclosingWhitespace: true
  },
  link: {
    open: function open(state, mark, parent, index) {
      state.inAutolink = isPlainURL(mark, parent, index);
      return state.inAutolink ? "<" : "[";
    },
    close: function close(state, mark, parent, index) {
      var inAutolink = state.inAutolink;
      state.inAutolink = undefined;
      return inAutolink ? ">" : "](" + mark.attrs.href.replace(/[\(\)"]/g, "\\$&") + (mark.attrs.title ? " \"".concat(mark.attrs.title.replace(/"/g, '\\"'), "\"") : "") + ")";
    },
    mixable: true
  },
  code: {
    open: function open(_state, _mark, parent, index) {
      return backticksFor(parent.child(index), -1);
    },
    close: function close(_state, _mark, parent, index) {
      return backticksFor(parent.child(index - 1), 1);
    },
    escape: false
  }
});
function backticksFor(node, side) {
  var ticks = /`+/g,
    m,
    len = 0;
  if (node.isText) while (m = ticks.exec(node.text)) len = Math.max(len, m[0].length);
  var result = len > 0 && side > 0 ? " `" : "`";
  for (var i = 0; i < len; i++) result += "`";
  if (len > 0 && side < 0) result += " ";
  return result;
}
function isPlainURL(link, parent, index) {
  if (link.attrs.title || !/^\w+:/.test(link.attrs.href)) return false;
  var content = parent.child(index);
  if (!content.isText || content.text != link.attrs.href || content.marks[content.marks.length - 1] != link) return false;
  return index == parent.childCount - 1 || !link.isInSet(parent.child(index + 1).marks);
}
var Markup = _createClass(function Markup(from, to, open, expel) {
  _classCallCheck(this, Markup);
  this.from = from;
  this.to = to;
  this.open = open;
  this.expel = expel;
});
var MarkdownSerializerState = function () {
  function MarkdownSerializerState(nodes, marks, options) {
    _classCallCheck(this, MarkdownSerializerState);
    this.nodes = nodes;
    this.marks = marks;
    this.options = options;
    this.delim = "";
    this.out = "";
    this.inlineContext = null;
    this.startOfLine = true;
    this.closed = null;
    this.inAutolink = undefined;
    this.inTightList = false;
    if (typeof this.options.tightLists == "undefined") this.options.tightLists = false;
    if (typeof this.options.hardBreakNodeName == "undefined") this.options.hardBreakNodeName = "hard_break";
  }
  return _createClass(MarkdownSerializerState, [{
    key: "flushClose",
    value: function flushClose() {
      var size = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : 2;
      if (this.closed) {
        if (!this.startOfLine) this.append("\n");
        if (size > 1) {
          var delimMin = this.delim;
          var trim = /\s+$/.exec(delimMin);
          if (trim) delimMin = delimMin.slice(0, delimMin.length - trim[0].length);
          for (var i = 1; i < size; i++) this.append(delimMin + "\n");
        }
        this.closed = null;
      }
    }
  }, {
    key: "getMark",
    value: function getMark(name) {
      var info = this.marks[name];
      if (!info) {
        if (this.options.strict !== false) throw new Error("Mark type `".concat(name, "` not supported by Markdown renderer"));
        info = blankMark;
      }
      return info;
    }
  }, {
    key: "wrapBlock",
    value: function wrapBlock(delim, firstDelim, node, f) {
      var old = this.delim;
      this.write(firstDelim != null ? firstDelim : delim);
      this.delim += delim;
      f();
      this.delim = old;
      this.closeBlock(node);
    }
  }, {
    key: "ensureNewLine",
    value: function ensureNewLine() {
      if (!this.startOfLine) this.append("\n");
    }
  }, {
    key: "append",
    value: function append(text) {
      if (text) {
        var inline = this.inlineContext;
        if (inline) {
          inline.text += text;
        } else {
          this.out += text;
          this.startOfLine = text[text.length - 1] == "\n";
        }
      }
    }
  }, {
    key: "write",
    value: function write(content) {
      if (!this.inlineContext) {
        this.flushClose();
        if (this.delim && this.startOfLine) this.append(this.delim);
      }
      if (content) this.append(content);
    }
  }, {
    key: "closeBlock",
    value: function closeBlock(node) {
      this.closed = node;
    }
  }, {
    key: "text",
    value: function text(_text) {
      var escape = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : true;
      var inline = this.inlineContext;
      if (inline) {
        inline.text += escape ? this.esc(_text, inline.start && !inline.text) : _text;
      } else {
        var lines = _text.split("\n");
        for (var i = 0; i < lines.length; i++) {
          this.write();
          this.append(escape ? this.esc(lines[i], false) : lines[i]);
          if (i != lines.length - 1) this.append("\n");
        }
      }
    }
  }, {
    key: "marker",
    value: function marker(text, opening, emphasis) {
      var inline = this.inlineContext;
      inline.markup.push(new Markup(inline.text.length, inline.text.length + text.length, opening, emphasis));
      inline.text += text;
    }
  }, {
    key: "endInline",
    value: function endInline() {
      var inline = this.inlineContext;
      this.inlineContext = null;
      this.text(processInline(inline), false);
    }
  }, {
    key: "render",
    value: function render(node, parent, index) {
      if (this.nodes[node.type.name]) {
        this.nodes[node.type.name](this, node, parent, index);
      } else {
        if (this.options.strict !== false) {
          throw new Error("Token type `" + node.type.name + "` not supported by Markdown renderer");
        } else if (!node.type.isLeaf) {
          if (node.type.inlineContent) this.renderInline(node);else this.renderContent(node);
          if (node.isBlock) this.closeBlock(node);
        }
      }
    }
  }, {
    key: "renderContent",
    value: function renderContent(parent) {
      var _this = this;
      parent.forEach(function (node, _, i) {
        return _this.render(node, parent, i);
      });
    }
  }, {
    key: "renderInline",
    value: function renderInline(parent) {
      var _this2 = this;
      var fromBlockStart = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : true;
      var _a, _b;
      if (!parent.childCount) return;
      var ownInline = !this.inlineContext;
      if (ownInline) this.inlineContext = {
        text: "",
        markup: [],
        start: fromBlockStart
      };
      var active = [];
      var _loop2 = function _loop2(index) {
        var node = index < parent.childCount ? parent.child(index) : null;
        var marks = node ? node.marks : [];
        if (node && node.type.name === _this2.options.hardBreakNodeName) marks = marks.filter(function (m) {
          if (index + 1 == parent.childCount) return false;
          var next = parent.child(index + 1);
          return m.isInSet(next.marks) && (!next.isText || /\S/.test(next.text));
        });
        var inner = marks.length ? marks[marks.length - 1] : null;
        var noEsc = inner && _this2.getMark(inner.type.name).escape === false;
        var len = marks.length - (noEsc ? 1 : 0);
        outer: for (var i = 0; i < len; i++) {
          var mark = marks[i];
          if (!_this2.getMark(mark.type.name).mixable) break;
          for (var j = 0; j < Math.min(len, active.length); j++) {
            var other = active[j];
            if (!_this2.getMark(other.type.name).mixable) break;
            if (mark.eq(other)) {
              if (i > j) marks = marks.slice(0, j).concat(mark).concat(marks.slice(j, i)).concat(marks.slice(i + 1, len));else if (j > i) marks = marks.slice(0, i).concat(marks.slice(i + 1, j)).concat(mark).concat(marks.slice(j, len));
              continue outer;
            }
          }
        }
        var keep = 0;
        while (keep < Math.min(active.length, len) && marks[keep].eq(active[keep])) ++keep;
        if (node || index == parent.childCount) while (keep < active.length) {
          var next = active.pop();
          _this2.marker(_this2.markString(next, false, parent, index), false, !!((_a = _this2.getMark(next.type.name)) === null || _a === void 0 ? void 0 : _a.expelEnclosingWhitespace));
        }
        if (!node) return 1;
        while (active.length < len) {
          var add = marks[active.length];
          active.push(add);
          _this2.marker(_this2.markString(add, true, parent, index), true, !!((_b = _this2.getMark(add.type.name)) === null || _b === void 0 ? void 0 : _b.expelEnclosingWhitespace));
        }
        if (noEsc && node.isText) _this2.text(_this2.markString(inner, true, parent, index) + node.text + _this2.markString(inner, false, parent, index + 1), false);else _this2.render(node, parent, index);
      };
      for (var index = 0;; index++) {
        if (_loop2(index)) break;
      }
      if (ownInline) this.endInline();
    }
  }, {
    key: "renderList",
    value: function renderList(node, delim, firstDelim) {
      var _this3 = this;
      if (this.closed && this.closed.type == node.type) this.flushClose(3);else if (this.inTightList) this.flushClose(1);
      var isTight = typeof node.attrs.tight != "undefined" ? node.attrs.tight : this.options.tightLists;
      var prevTight = this.inTightList;
      this.inTightList = isTight;
      node.forEach(function (child, _, i) {
        if (i && isTight) _this3.flushClose(1);
        _this3.wrapBlock(delim, firstDelim(i), node, function () {
          return _this3.render(child, node, i);
        });
      });
      this.inTightList = prevTight;
    }
  }, {
    key: "esc",
    value: function esc(str) {
      var startOfLine = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : false;
      str = str.replace(/[`*\\~\[\]_]/g, function (m, i) {
        return m == "_" && i > 0 && i + 1 < str.length && str[i - 1].match(/\w/) && str[i + 1].match(/\w/) ? m : "\\" + m;
      });
      if (startOfLine) str = str.replace(/^(\+[ ]|[\-*>])/, "\\$&").replace(/^(\s*)(#{1,6})(\s|$)/, '$1\\$2$3').replace(/^(\s*\d+)\.\s/, "$1\\. ");
      if (this.options.escapeExtraCharacters) str = str.replace(this.options.escapeExtraCharacters, "\\$&");
      return str;
    }
  }, {
    key: "quote",
    value: function quote(str) {
      var wrap = str.indexOf('"') == -1 ? '""' : str.indexOf("'") == -1 ? "''" : "()";
      return wrap[0] + str + wrap[1];
    }
  }, {
    key: "repeat",
    value: function repeat(str, n) {
      var out = "";
      for (var i = 0; i < n; i++) out += str;
      return out;
    }
  }, {
    key: "markString",
    value: function markString(mark, open, parent, index) {
      var info = this.getMark(mark.type.name);
      var value = open ? info.open : info.close;
      return typeof value == "string" ? value : value(this, mark, parent, index);
    }
  }, {
    key: "getEnclosingWhitespace",
    value: function getEnclosingWhitespace(text) {
      return {
        leading: (text.match(/^(\s+)/) || [undefined])[0],
        trailing: (text.match(/(\s+)$/) || [undefined])[0]
      };
    }
  }]);
}();
function patchInline(text, markup, from, to, insert) {
  text = text.slice(0, from) + insert + text.slice(to);
  var off = insert.length - (to - from);
  var _iterator = _createForOfIteratorHelper(markup),
    _step;
  try {
    for (_iterator.s(); !(_step = _iterator.n()).done;) {
      var m = _step.value;
      if (m.from >= from) m.from += off;
      if (m.to > to) m.to += off;
    }
  } catch (err) {
    _iterator.e(err);
  } finally {
    _iterator.f();
  }
  return text;
}
var Punctuation = /[!"#$%&'()*+,\-.\/:;<=>?@\[\\\]^_`{|}~\xA1\u2010-\u2027]/;
try {
  Punctuation = new RegExp("[\\p{S}|\\p{P}]", "u");
} catch (_) {}
function processInline(_ref) {
  var text = _ref.text,
    markup = _ref.markup;
  for (var i = 0; i < markup.length;) {
    var _markup$i = markup[i++],
      from = _markup$i.from,
      to = _markup$i.to,
      open = _markup$i.open,
      expel = _markup$i.expel;
    if (expel) {
      while (i < markup.length && markup[i].from == to && markup[i].expel && markup[i].open == open) to = markup[i++].to;
      var chBefore = from ? text[from - 1] : " ";
      var chAfter = to == text.length ? " " : text[to];
      var spaceBefore = /\s/.test(chBefore),
        puncBefore = Punctuation.test(chBefore);
      var spaceAfter = /\s/.test(chAfter),
        puncAfter = Punctuation.test(chAfter);
      if (open) {
        if (spaceAfter || puncAfter && !spaceBefore && !puncBefore) {
          for (var j = i; j < markup.length && markup[j].from == to; j++) to = markup[j].to;
          var end = to;
          while (end < text.length && /\s/.test(text[end])) end++;
          if (end > to) {
            var space = text.slice(to, end);
            text = patchInline(text, markup, to, end, "");
            text = patchInline(text, markup, from, from, space);
          } else {
            text = patchInline(text, markup, from, from, " ");
          }
        }
      } else {
        if (spaceBefore || puncBefore && !spaceAfter && !puncAfter) {
          for (var _j = i - 1; _j > 0 && markup[_j - 1].to == from; _j--) from = markup[_j - 1].from;
          var start = from;
          while (start > 0 && /\s/.test(text[start - 1])) start--;
          if (start < from) {
            text = patchInline(text, markup, to, to, text.slice(start, from));
            text = patchInline(text, markup, start, from, "");
          } else {
            text = patchInline(text, markup, to, to, " ");
          }
        }
      }
    } else if (open && text[from] == "[" && from && text[from - 1] == "!") {
      var backslashes = 0,
        pos = from - 1;
      while (pos > 0 && text[pos - 1] == "\\") {
        backslashes++;
        pos--;
      }
      if (backslashes % 2 == 0) text = patchInline(text, markup, from - 1, from - 1, "\\");
    }
  }
  var dropped = false;
  for (var _i = 0; _i < markup.length - 1;) {
    var before = markup[_i],
      after = markup[_i + 1];
    if (before.open && !after.open && before.to == after.from) {
      var _start = before.from,
        _end = after.to,
        startI = _i,
        endI = _i + 2;
      for (; startI > 0 && endI < markup.length - 1; startI--, endI++) {
        before = markup[startI - 1];
        after = markup[endI];
        if (before.to != _start || !before.open || after.from != _end || after.open) break;
        _start = before.from;
        _end = after.to;
      }
      markup.splice(startI, endI - startI);
      text = patchInline(text, markup, _start, _end, "");
      _i = startI;
      dropped = true;
    } else {
      _i++;
    }
  }
  return dropped ? processInline({
    text: text,
    markup: markup
  }) : text;
}
exports.MarkdownParser = MarkdownParser;
exports.MarkdownSerializer = MarkdownSerializer;
exports.MarkdownSerializerState = MarkdownSerializerState;
exports.defaultMarkdownParser = defaultMarkdownParser;
exports.defaultMarkdownSerializer = defaultMarkdownSerializer;
exports.schema = schema;
