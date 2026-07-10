import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi, SystemConfigRow } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Settings } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

function ConfigField({ row }: { row: SystemConfigRow }) {
  const qc = useQueryClient();
  const [value, setValue] = useState(String(row.value ?? ""));
  const [dirty, setDirty] = useState(false);

  const mutation = useMutation({
    mutationFn: (v: unknown) => adminApi.updateSystemConfig({ key: row.key, value: v }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "system-config"] });
      setDirty(false);
      toast.success(`Updated ${row.key}`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function handleSave() {
    const parsed = Number(value);
    mutation.mutate(isNaN(parsed) ? value : parsed);
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-mono text-gray-700">{row.key}</CardTitle>
        {row.description && <CardDescription className="text-sm">{row.description}</CardDescription>}
      </CardHeader>
      <CardContent>
        <div className="flex gap-2 items-end flex-wrap">
          <div className="flex-1 min-w-[120px] space-y-1">
            <Label htmlFor={row.key} className="text-xs text-gray-500">Value</Label>
            <Input
              id={row.key}
              inputMode="numeric"
              value={value}
              onChange={(e) => { setValue(e.target.value); setDirty(true); }}
              className="font-mono"
            />
          </div>
          <Button
            onClick={handleSave}
            disabled={!dirty || mutation.isPending}
            className="shrink-0 w-full sm:w-auto"
          >
            {mutation.isPending ? "Saving..." : "Save"}
          </Button>
        </div>
        <p className="text-xs text-gray-400 mt-2">
          Last updated: {format(new Date(row.updated_at), "MMM d, yyyy HH:mm")}
        </p>
      </CardContent>
    </Card>
  );
}

export default function SystemConfigPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "system-config"],
    queryFn: adminApi.getSystemConfig,
  });

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-xl">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">System Configuration</h2>
        <p className="text-sm text-gray-500 mt-0.5">Adjust platform-wide settings. Changes take effect immediately.</p>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-32 w-full rounded-xl" />)}
        </div>
      ) : !data?.length ? (
        <div className="text-center py-16 text-gray-400">
          <Settings className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>No configuration keys found</p>
        </div>
      ) : (
        <div className="space-y-3">
          {data.map((row) => <ConfigField key={row.key} row={row} />)}
        </div>
      )}
    </div>
  );
}
