import { useState, useEffect } from "react";
import { db, collection, onSnapshot, addDoc, serverTimestamp } from "../firebase/config.js";
import { MdClose } from "react-icons/md";

export default function TagInput({ value = [], onChange, placeholder }) {
  const [inputValue, setInputValue] = useState("");
  const [allTags, setAllTags] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, "descriptionTags"), (snap) => {
      setAllTags(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return unsub;
  }, []);

  // Filter out already selected tags, and filter by input text
  const filteredTags = allTags.filter(
    (t) =>
      t.name.toLowerCase().includes(inputValue.toLowerCase()) &&
      !value.includes(t.name)
  );

  const handleKeyDown = async (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const tag = inputValue.trim();
      if (!tag || value.includes(tag)) return;

      // Check if tag exists in DB
      const exists = allTags.find((t) => t.name.toLowerCase() === tag.toLowerCase());
      if (!exists) {
        // Create new tag
        await addDoc(collection(db, "descriptionTags"), { name: tag, createdAt: serverTimestamp() });
      }
      onChange([...value, tag]);
      setInputValue("");
      setShowDropdown(false);
    }
  };

  const handleSelect = (tagName) => {
    if (!value.includes(tagName)) {
      onChange([...value, tagName]);
    }
    setInputValue("");
    setShowDropdown(false);
  };

  const handleRemove = (tagToRemove) => {
    onChange(value.filter((t) => t !== tagToRemove));
  };

  return (
    <div className="tag-input-wrapper">
      <div className="tag-input-box">
        {value.map((tag) => (
          <span key={tag} className="tag-pill">
            {tag}
            <button type="button" onClick={() => handleRemove(tag)}>
              <MdClose size={12} />
            </button>
          </span>
        ))}
        <input
          type="text"
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            setShowDropdown(true);
          }}
          onKeyDown={handleKeyDown}
          onFocus={() => setShowDropdown(true)}
          onBlur={() => setTimeout(() => setShowDropdown(false), 200)}
          placeholder={value.length === 0 ? placeholder : ""}
          className="tag-input-field"
        />
      </div>
      
      {/* Dropdown: Shows all available tags on focus, filters as you type */}
      {showDropdown && filteredTags.length > 0 && (
        <ul className="tag-dropdown">
          {filteredTags.map((t) => (
            <li key={t.id} onClick={() => handleSelect(t.name)}>
              {t.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}