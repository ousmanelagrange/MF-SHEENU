import { App, Button, DatePicker, Form, Input, Modal, Popconfirm, Select, Space, Tag } from "antd";
import dayjs from "dayjs";
import { useCallback, useEffect, useState } from "react";
import { api } from "../../../lib/api";
import type { PersonDetail, Title, TitleHolding } from "../../../types";

type EditForm = {
  title_id: string;
  conferred_by?: string | null;
  conferred_on?: dayjs.Dayjs | null;
  ended_on?: dayjs.Dayjs | null;
};

function formatDate(value: string | null) {
  return value ? dayjs(value).format("D MMMM YYYY") : "date inconnue";
}

export function PersonTitles({
  personId,
  onChanged,
}: {
  personId: string;
  onChanged: (person: PersonDetail) => void;
}) {
  const { message } = App.useApp();
  const [form] = Form.useForm<EditForm>();
  const [holdings, setHoldings] = useState<TitleHolding[]>([]);
  const [titles, setTitles] = useState<Title[]>([]);
  const [editing, setEditing] = useState<TitleHolding | null>(null);
  const [saving, setSaving] = useState(false);

  const titleName = (id: string) => titles.find((t) => t.id === id)?.name ?? "Titre inconnu";

  const load = useCallback(async () => {
    const [items, catalog] = await Promise.all([
      api<TitleHolding[]>(`/persons/${personId}/titles`),
      api<Title[]>("/titles"),
    ]);
    setHoldings(items);
    setTitles(catalog);
  }, [personId]);

  useEffect(() => {
    void load().catch((e: Error) => message.error(e.message));
  }, [load, message]);

  const refresh = async () => {
    await load();
    onChanged(await api<PersonDetail>(`/persons/${personId}`));
  };

  const openEdit = (holding: TitleHolding) => {
    setEditing(holding);
    form.setFieldsValue({
      title_id: holding.title_id,
      conferred_by: holding.conferred_by,
      conferred_on: holding.conferred_on ? dayjs(holding.conferred_on) : null,
      ended_on: holding.ended_on ? dayjs(holding.ended_on) : null,
    });
  };

  const save = async (values: EditForm) => {
    if (!editing) return;
    setSaving(true);
    try {
      await api(`/title-holdings/${editing.id}`, {
        method: "PATCH",
        body: {
          title_id: values.title_id,
          conferred_by: values.conferred_by || null,
          conferred_on: values.conferred_on?.format("YYYY-MM-DD") ?? null,
          ended_on: values.ended_on?.format("YYYY-MM-DD") ?? null,
        },
      });
      message.success("Titre attribué mis à jour.");
      setEditing(null);
      await refresh();
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await api(`/title-holdings/${id}`, { method: "DELETE" });
      message.success("Titre retiré.");
      await refresh();
    } catch (e) {
      message.error((e as Error).message);
    }
  };

  return (
    <section className="kin-group">
      <h2>Titres attribués</h2>
      {holdings.length === 0 ? (
        <p className="muted">Aucun titre attribué.</p>
      ) : (
        <Space direction="vertical" style={{ width: "100%" }}>
          {holdings.map((h) => (
            <div
              key={h.id}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                padding: "10px 12px",
                border: "1px solid var(--line, #e5e7eb)",
                borderRadius: 8,
                background: "var(--surface, #fff)",
              }}
            >
              <div>
                <strong>{titleName(h.title_id)}</strong>
                <div className="muted">
                  {formatDate(h.conferred_on)}
                  {h.conferred_by ? ` · ${h.conferred_by}` : ""}
                </div>
              </div>
              <Space wrap>
                {h.ended_on ? <Tag>Retiré</Tag> : <Tag color="green">Actif</Tag>}
                <Button size="small" onClick={() => openEdit(h)}>
                  Modifier
                </Button>
                <Popconfirm title="Retirer ce titre ?" onConfirm={() => void remove(h.id)}>
                  <Button size="small" danger>
                    Retirer
                  </Button>
                </Popconfirm>
              </Space>
            </div>
          ))}
        </Space>
      )}

      <Modal
        title="Modifier le titre attribué"
        open={!!editing}
        onCancel={() => setEditing(null)}
        footer={null}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" onFinish={(values) => void save(values)}>
          <Form.Item name="title_id" label="Titre" rules={[{ required: true, message: "Choisissez un titre." }]}>
            <Select
              showSearch
              optionFilterProp="label"
              options={titles.map((t) => ({ value: t.id, label: t.name }))}
            />
          </Form.Item>
          <Form.Item name="conferred_by" label="Attribué par">
            <Input placeholder="Autorité, cérémonie…" />
          </Form.Item>
          <Space.Compact block>
            <Form.Item name="conferred_on" label="Date d'attribution" style={{ flex: 1 }}>
              <DatePicker style={{ width: "100%" }} placeholder="Date d'attribution" />
            </Form.Item>
            <Form.Item name="ended_on" label="Date de retrait" style={{ flex: 1 }}>
              <DatePicker style={{ width: "100%" }} placeholder="Date de retrait" />
            </Form.Item>
          </Space.Compact>
          <Button type="primary" htmlType="submit" block loading={saving}>
            Enregistrer
          </Button>
        </Form>
      </Modal>
    </section>
  );
}
