import { useEffect } from 'react';

export function useSeo({ title, description, robots = 'index, follow' }) {
  useEffect(() => {
    if (title) document.title = title;

    const setMeta = (name, content) => {
      let tag = document.querySelector(`meta[name="${name}"]`);
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute('name', name);
        document.head.appendChild(tag);
      }
      tag.setAttribute('content', content);
    };

    if (description) setMeta('description', description);
    if (robots) setMeta('robots', robots);
  }, [title, description, robots]);
}
