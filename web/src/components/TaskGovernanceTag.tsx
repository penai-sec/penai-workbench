import { StatusPill, Tooltip } from "../ui";
import { Task } from "../api/types";

type Props = {
  task: Task;
};

export default function TaskGovernanceTag({ task }: Props) {
  if (!task.governance_label || !task.governance_state) return null;
  return (
    <Tooltip content={task.governance_detail || task.governance_label}>
      <span>
        <StatusPill
          tone={task.governance_state === "BREADTH_FIRST_WAITING" ? "wait" : "run"}
          label={task.governance_label}
          pulse={false}
        />
      </span>
    </Tooltip>
  );
}
